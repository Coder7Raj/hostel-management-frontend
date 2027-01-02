import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarDays,
  CircleAlert,
  History,
  Plus,
  RefreshCw,
  Users,
  Wheat,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useWorkspace } from "../../contexts/useWorkspace";
import { api } from "../../lib/api";

const SESSIONS = [
  { value: "BREAKFAST", label: "Breakfast" },
  { value: "LUNCH", label: "Lunch" },
  { value: "DINNER", label: "Dinner" },
];

function todayDhaka() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function dateInDhaka(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00+06:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

function monthName(year, month) {
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function getError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function number(value) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function quantity(value, suffix = "bowls") {
  return `${number(value).toFixed(2)} ${suffix}`;
}

function inputClass() {
  return "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-4 focus:ring-cyan-500/10 disabled:bg-slate-100";
}

function StatusBadge({ status }) {
  const styles = {
    SUFFICIENT: "border-emerald-200 bg-emerald-50 text-emerald-700",
    LOW: "border-amber-200 bg-amber-50 text-amber-700",
    OWED: "border-red-200 bg-red-50 text-red-700",
  };

  const labels = {
    SUFFICIENT: "Sufficient",
    LOW: "Low",
    OWED: "Owed",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${
        styles[status] || "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      {labels[status] || status || "Unknown"}
    </span>
  );
}

function CycleBadge({ status }) {
  const styles = {
    OPEN: "bg-emerald-50 text-emerald-700",
    DRAFT: "bg-slate-100 text-slate-600",
    READY_FOR_REVIEW: "bg-blue-50 text-blue-700",
    CLOSED: "bg-violet-50 text-violet-700",
    REOPENED: "bg-amber-50 text-amber-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {(status || "UNKNOWN").replaceAll("_", " ")}
    </span>
  );
}

function SummaryCard({ title, value, description, icon: Icon, tone }) {
  const tones = {
    cyan: "bg-cyan-50 text-cyan-700",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
            tones[tone] || tones.cyan
          }`}
        >
          <Icon size={19} />
        </div>
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block min-w-0 text-sm font-semibold text-slate-700">
      {label}
      {children}
      {hint && (
        <span className="mt-1 block text-xs font-normal text-slate-400">
          {hint}
        </span>
      )}
    </label>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center">
      <Wheat className="mx-auto h-8 w-8 text-slate-300" />
      <p className="mt-3 text-sm font-bold text-slate-700">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
        {description}
      </p>
    </div>
  );
}

function SectionTitle({ title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

function effectiveSignedBowls(transaction, transactions) {
  const adjustments = transactions.filter(
    (item) => item.originalTransactionId === transaction.id,
  );

  return adjustments.reduce(
    (sum, item) => sum + number(item.signedBowls),
    number(transaction.signedBowls),
  );
}

export default function RicePage() {
  const queryClient = useQueryClient();
  const { selectedWorkspaceId, selectedWorkspace } = useWorkspace();

  const roles = selectedWorkspace?.roles || [];
  const canManage = roles.includes("RICE_MANAGER");
  const canHistoricalCorrect =
    roles.includes("RICE_MANAGER") || roles.includes("MAIN_ADMIN");

  const [requestedCycleId, setRequestedCycleId] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  const [depositForm, setDepositForm] = useState({
    membershipId: "",
    depositKg: "",
    transactionDate: todayDhaka(),
    description: "",
  });

  const [consumptionForm, setConsumptionForm] = useState({
    membershipId: "",
    session: "LUNCH",
    actualBowls: "1.00",
    transactionDate: todayDhaka(),
    reason: "",
    description: "",
  });

  const [correctionTarget, setCorrectionTarget] = useState(null);
  const [correctionForm, setCorrectionForm] = useState({
    correctedSignedBowls: "",
    reason: "",
  });

  const cyclesQuery = useQuery({
    queryKey: ["monthly-cycles", selectedWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/monthly-cycles`,
      );
      return response.data.cycles || response.data.data || [];
    },
    enabled: Boolean(selectedWorkspaceId),
  });

  const cycles = cyclesQuery.data || [];

  const selectedCycleId = useMemo(() => {
    if (!cycles.length) return "";
    if (cycles.some((cycle) => cycle.id === requestedCycleId)) {
      return requestedCycleId;
    }
    return cycles.find((cycle) => cycle.status === "OPEN")?.id || cycles[0].id;
  }, [cycles, requestedCycleId]);

  const selectedCycle = cycles.find((cycle) => cycle.id === selectedCycleId);

  const isOpen = selectedCycle?.status === "OPEN";
  const isReopened = selectedCycle?.status === "REOPENED";
  const canWrite = canManage && isOpen;
  const canCorrect = canHistoricalCorrect && isReopened;

  const riceBase = `/workspaces/${selectedWorkspaceId}/rice/${selectedCycleId}`;

  const riceQuery = useQuery({
    queryKey: ["rice-overview", selectedWorkspaceId, selectedCycleId],
    queryFn: async () => {
      const response = await api.get(riceBase);
      return response.data.data;
    },
    enabled: Boolean(selectedWorkspaceId && selectedCycleId),
  });

  const overview = riceQuery.data;
  const residents = overview?.residents || [];
  const transactions = overview?.transactions || [];
  const summary = overview?.summary || {};

  const activeResidents = residents.filter(
    (resident) => resident.membershipStatus === "ACTIVE",
  );

  const dateMin = selectedCycle ? dateInDhaka(selectedCycle.startsAt) : "";
  const dateMax = selectedCycle
    ? (() => {
        const end = new Date(selectedCycle.endsAt);
        end.setDate(end.getDate() - 1);
        return dateInDhaka(end);
      })()
    : "";

  const refreshRice = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["rice-overview", selectedWorkspaceId, selectedCycleId],
    });
  };

  const depositMutation = useMutation({
    mutationFn: async (values) => {
      const response = await api.post(`${riceBase}/deposits`, values);
      return response.data;
    },
    onSuccess: async () => {
      toast.success("Rice deposit recorded successfully.");
      setDepositForm({
        membershipId: "",
        depositKg: "",
        transactionDate: todayDhaka(),
        description: "",
      });
      await refreshRice();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const consumptionMutation = useMutation({
    mutationFn: async (values) => {
      const response = await api.post(`${riceBase}/consumptions`, values);
      return response.data;
    },
    onSuccess: async () => {
      toast.success("Rice consumption recorded successfully.");
      setConsumptionForm({
        membershipId: "",
        session: "LUNCH",
        actualBowls: "1.00",
        transactionDate: todayDhaka(),
        reason: "",
        description: "",
      });
      await refreshRice();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const correctionMutation = useMutation({
    mutationFn: async ({ transactionId, values, historical }) => {
      const endpoint = historical
        ? `${riceBase}/transactions/${transactionId}/historical-corrections`
        : `${riceBase}/transactions/${transactionId}/adjustments`;

      const response = await api.post(endpoint, values);
      return response.data;
    },
    onSuccess: async (_, variables) => {
      toast.success(
        variables.historical
          ? "Historical rice correction recorded."
          : "Rice adjustment recorded.",
      );
      setCorrectionTarget(null);
      setCorrectionForm({
        correctedSignedBowls: "",
        reason: "",
      });
      await refreshRice();
    },
    onError: (error) => toast.error(getError(error)),
  });

  function submitDeposit(event) {
    event.preventDefault();

    if (!depositForm.membershipId) {
      toast.error("Select a resident.");
      return;
    }

    if (number(depositForm.depositKg) <= 0) {
      toast.error("Enter a valid rice quantity in kilograms.");
      return;
    }

    depositMutation.mutate({
      ...depositForm,
      description: depositForm.description.trim() || undefined,
    });
  }

  function submitConsumption(event) {
    event.preventDefault();

    if (!consumptionForm.membershipId) {
      toast.error("Select a resident.");
      return;
    }

    const bowls = number(consumptionForm.actualBowls);

    if (bowls <= 0 || bowls * 2 !== Math.round(bowls * 2)) {
      toast.error(
        "Rice quantity must be positive and use half-bowl increments.",
      );
      return;
    }

    consumptionMutation.mutate({
      ...consumptionForm,
      reason: consumptionForm.reason.trim() || undefined,
      description: consumptionForm.description.trim() || undefined,
    });
  }

  function openCorrection(transaction) {
    const currentAmount = effectiveSignedBowls(transaction, transactions);

    setCorrectionTarget(transaction.id);
    setCorrectionForm({
      correctedSignedBowls: currentAmount.toFixed(2),
      reason: "",
    });
  }

  function submitCorrection(event) {
    event.preventDefault();

    if (!correctionTarget) return;

    const corrected = number(correctionForm.correctedSignedBowls);

    if (corrected * 2 !== Math.round(corrected * 2)) {
      toast.error("Corrected quantity must use half-bowl increments.");
      return;
    }

    if (correctionForm.reason.trim().length < 5) {
      toast.error(
        "Please provide a correction reason of at least 5 characters.",
      );
      return;
    }

    const target = transactions.find(
      (transaction) => transaction.id === correctionTarget,
    );

    if (!target) return;

    if (target.type === "DEPOSIT" && corrected <= 0) {
      toast.error("A corrected deposit must be positive.");
      return;
    }

    if (target.type === "CONSUMPTION" && corrected >= 0) {
      toast.error("A corrected consumption must be negative.");
      return;
    }

    correctionMutation.mutate({
      transactionId: correctionTarget,
      historical: isReopened,
      values: {
        correctedSignedBowls: corrected.toFixed(2),
        reason: correctionForm.reason.trim(),
      },
    });
  }

  if (!selectedWorkspaceId) {
    return (
      <EmptyState
        title="No workspace selected"
        description="Create or join a workspace before managing rice accounts."
      />
    );
  }

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "residents", label: "Resident accounts" },
    { id: "transactions", label: "Transactions" },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-cyan-700">
            <Wheat size={17} />
            Rice management
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Rice accounts
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Track resident rice balances, deposits, consumption, and transaction
            corrections transparently.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="text-xs font-semibold text-slate-500">
            Monthly cycle
            <select
              value={selectedCycleId}
              onChange={(event) => {
                setRequestedCycleId(event.target.value);
                setCorrectionTarget(null);
              }}
              className={`${inputClass()} min-w-52`}
              disabled={cyclesQuery.isLoading || cycles.length === 0}
            >
              {cycles.length === 0 && (
                <option value="">No monthly cycle</option>
              )}
              {cycles.map((cycle) => (
                <option key={cycle.id} value={cycle.id}>
                  {monthName(cycle.year, cycle.month)}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => riceQuery.refetch()}
            disabled={riceQuery.isFetching || !selectedCycleId}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={riceQuery.isFetching ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {cyclesQuery.isLoading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading monthly cycles...
        </div>
      )}

      {cyclesQuery.isError && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={19} />
          {getError(cyclesQuery.error)}
        </div>
      )}

      {!cyclesQuery.isLoading && cycles.length === 0 && (
        <EmptyState
          title="No monthly cycle exists yet"
          description="Ask the Main Admin to create a monthly cycle before recording rice transactions."
        />
      )}

      {selectedCycle && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
                <CalendarDays size={19} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  {monthName(selectedCycle.year, selectedCycle.month)}
                </p>
                <p className="text-xs text-slate-500">
                  Rice ledger for this monthly cycle
                </p>
              </div>
            </div>
            <CycleBadge status={selectedCycle.status} />
          </div>

          {!isOpen && !isReopened && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <CircleAlert size={19} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">This cycle is not open.</p>
                <p className="mt-1 leading-5">
                  Rice deposits and consumption can only be recorded while the
                  cycle is OPEN.
                </p>
              </div>
            </div>
          )}

          {isReopened && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <History size={19} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">Historical correction mode</p>
                <p className="mt-1 leading-5">
                  This cycle is reopened. Authorized managers can correct
                  original rice transactions. New deposits and consumption
                  records are disabled.
                </p>
              </div>
            </div>
          )}

          {!canManage && (
            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
              You have read-only access to rice accounts. An assigned Rice
              Manager can record deposits, consumption, and normal adjustments.
            </div>
          )}

          {riceQuery.isLoading && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading rice accounts...
            </div>
          )}

          {riceQuery.isError && (
            <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle size={19} />
              {getError(riceQuery.error)}
            </div>
          )}

          {overview && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <SummaryCard
                  title="Total deposited"
                  value={quantity(summary.totalDepositedBowls)}
                  description="Rice added to resident accounts"
                  icon={ArrowDownCircle}
                  tone="blue"
                />
                <SummaryCard
                  title="Total consumed"
                  value={quantity(summary.totalConsumedBowls)}
                  description="Rice consumption recorded"
                  icon={ArrowUpCircle}
                  tone="amber"
                />
                <SummaryCard
                  title="Net rice movement"
                  value={quantity(summary.netTransactionBowls)}
                  description="Deposits minus consumption"
                  icon={Wheat}
                  tone="cyan"
                />
                <SummaryCard
                  title="Resident accounts"
                  value={residents.length}
                  description={`${activeResidents.length} active residents`}
                  icon={Users}
                  tone="red"
                />
              </div>

              <div className="flex gap-2 overflow-x-auto border-b border-slate-200">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition ${
                      activeTab === tab.id
                        ? "border-cyan-600 text-cyan-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div className="grid gap-5 xl:grid-cols-2">
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <SectionTitle
                        title="Rice account status"
                        description="Current balance status for all residents"
                      />

                      <div className="space-y-3">
                        {residents.length === 0 && (
                          <EmptyState
                            title="No resident accounts"
                            description="Resident rice accounts will appear here."
                          />
                        )}

                        {residents.slice(0, 8).map((resident) => (
                          <div
                            key={resident.membershipId}
                            className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-800">
                                {resident.user?.name || "Resident"}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {resident.membershipStatus}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-bold text-slate-800">
                                {quantity(resident.balanceBowls)}
                              </p>
                              <div className="mt-1">
                                <StatusBadge status={resident.riceStatus} />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <SectionTitle
                        title="Recent rice transactions"
                        description="Latest activity in this monthly cycle"
                        action={
                          <button
                            type="button"
                            onClick={() => setActiveTab("transactions")}
                            className="text-xs font-bold text-cyan-700 hover:text-cyan-900"
                          >
                            View all
                          </button>
                        }
                      />

                      <div className="space-y-3">
                        {transactions.slice(0, 7).map((transaction) => (
                          <div
                            key={transaction.id}
                            className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"
                          >
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                number(transaction.signedBowls) >= 0
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {number(transaction.signedBowls) >= 0 ? (
                                <ArrowDownCircle size={17} />
                              ) : (
                                <ArrowUpCircle size={17} />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-slate-800">
                                {transaction.resident?.name || "Resident"} ·{" "}
                                {transaction.type}
                              </p>
                              <p className="text-xs text-slate-500">
                                {formatDate(transaction.transactionDate)}
                              </p>
                            </div>
                            <p
                              className={`shrink-0 text-sm font-bold ${
                                number(transaction.signedBowls) >= 0
                                  ? "text-emerald-700"
                                  : "text-amber-700"
                              }`}
                            >
                              {number(transaction.signedBowls) > 0 ? "+" : ""}
                              {quantity(transaction.signedBowls)}
                            </p>
                          </div>
                        ))}

                        {transactions.length === 0 && (
                          <EmptyState
                            title="No transactions yet"
                            description="Rice deposits and consumption will appear here."
                          />
                        )}
                      </div>
                    </section>
                  </div>

                  {canWrite && (
                    <div className="grid gap-5 xl:grid-cols-2">
                      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <SectionTitle
                          title="Record rice deposit"
                          description="Add rice to a resident's account in kilograms."
                        />

                        <form onSubmit={submitDeposit} className="space-y-4">
                          <Field label="Resident">
                            <select
                              required
                              value={depositForm.membershipId}
                              onChange={(event) =>
                                setDepositForm((current) => ({
                                  ...current,
                                  membershipId: event.target.value,
                                }))
                              }
                              className={inputClass()}
                            >
                              <option value="">Select resident</option>
                              {activeResidents.map((resident) => (
                                <option
                                  key={resident.membershipId}
                                  value={resident.membershipId}
                                >
                                  {resident.user?.name || "Resident"}
                                </option>
                              ))}
                            </select>
                          </Field>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Rice quantity (kg)">
                              <input
                                required
                                type="number"
                                min="0.001"
                                step="0.001"
                                value={depositForm.depositKg}
                                onChange={(event) =>
                                  setDepositForm((current) => ({
                                    ...current,
                                    depositKg: event.target.value,
                                  }))
                                }
                                placeholder="e.g. 5"
                                className={inputClass()}
                              />
                            </Field>

                            <Field label="Deposit date">
                              <input
                                required
                                type="date"
                                min={dateMin}
                                max={dateMax}
                                value={depositForm.transactionDate}
                                onChange={(event) =>
                                  setDepositForm((current) => ({
                                    ...current,
                                    transactionDate: event.target.value,
                                  }))
                                }
                                className={inputClass()}
                              />
                            </Field>
                          </div>

                          <Field label="Description (optional)">
                            <input
                              value={depositForm.description}
                              onChange={(event) =>
                                setDepositForm((current) => ({
                                  ...current,
                                  description: event.target.value,
                                }))
                              }
                              maxLength={500}
                              placeholder="Deposit note"
                              className={inputClass()}
                            />
                          </Field>

                          <button
                            type="submit"
                            disabled={depositMutation.isPending}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-cyan-800 disabled:opacity-50"
                          >
                            <Plus size={17} />
                            {depositMutation.isPending
                              ? "Saving deposit..."
                              : "Record deposit"}
                          </button>
                        </form>
                      </section>

                      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <SectionTitle
                          title="Record rice consumption"
                          description="Record actual rice consumed for a meal session."
                        />

                        <form
                          onSubmit={submitConsumption}
                          className="space-y-4"
                        >
                          <Field label="Resident">
                            <select
                              required
                              value={consumptionForm.membershipId}
                              onChange={(event) =>
                                setConsumptionForm((current) => ({
                                  ...current,
                                  membershipId: event.target.value,
                                }))
                              }
                              className={inputClass()}
                            >
                              <option value="">Select resident</option>
                              {activeResidents.map((resident) => (
                                <option
                                  key={resident.membershipId}
                                  value={resident.membershipId}
                                >
                                  {resident.user?.name || "Resident"}
                                </option>
                              ))}
                            </select>
                          </Field>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Meal session">
                              <select
                                value={consumptionForm.session}
                                onChange={(event) =>
                                  setConsumptionForm((current) => ({
                                    ...current,
                                    session: event.target.value,
                                  }))
                                }
                                className={inputClass()}
                              >
                                {SESSIONS.map((session) => (
                                  <option
                                    key={session.value}
                                    value={session.value}
                                  >
                                    {session.label}
                                  </option>
                                ))}
                              </select>
                            </Field>

                            <Field
                              label="Actual rice (bowls)"
                              hint="Use half-bowl increments, e.g. 0.50, 1.00."
                            >
                              <input
                                required
                                type="number"
                                min="0.5"
                                step="0.5"
                                value={consumptionForm.actualBowls}
                                onChange={(event) =>
                                  setConsumptionForm((current) => ({
                                    ...current,
                                    actualBowls: event.target.value,
                                  }))
                                }
                                className={inputClass()}
                              />
                            </Field>
                          </div>

                          <Field label="Consumption date">
                            <input
                              required
                              type="date"
                              min={dateMin}
                              max={dateMax}
                              value={consumptionForm.transactionDate}
                              onChange={(event) =>
                                setConsumptionForm((current) => ({
                                  ...current,
                                  transactionDate: event.target.value,
                                }))
                              }
                              className={inputClass()}
                            />
                          </Field>

                          <Field
                            label="Reason (optional unless meal is OFF)"
                            hint="A reason is required when recording rice consumption for a meal marked OFF."
                          >
                            <textarea
                              rows={2}
                              maxLength={500}
                              value={consumptionForm.reason}
                              onChange={(event) =>
                                setConsumptionForm((current) => ({
                                  ...current,
                                  reason: event.target.value,
                                }))
                              }
                              placeholder="Explain unusual consumption or an OFF-meal exception"
                              className={inputClass()}
                            />
                          </Field>

                          <Field label="Description (optional)">
                            <input
                              maxLength={500}
                              value={consumptionForm.description}
                              onChange={(event) =>
                                setConsumptionForm((current) => ({
                                  ...current,
                                  description: event.target.value,
                                }))
                              }
                              placeholder="Additional note"
                              className={inputClass()}
                            />
                          </Field>

                          <button
                            type="submit"
                            disabled={consumptionMutation.isPending}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                          >
                            <ArrowUpCircle size={17} />
                            {consumptionMutation.isPending
                              ? "Saving consumption..."
                              : "Record consumption"}
                          </button>
                        </form>
                      </section>
                    </div>
                  )}

                  {!canWrite && canManage && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
                      Deposit and consumption forms become available when the
                      Main Admin opens this monthly cycle.
                    </div>
                  )}
                </div>
              )}

              {activeTab === "residents" && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <SectionTitle
                    title="Resident rice accounts"
                    description="Balances and status are calculated automatically from the rice ledger."
                  />

                  {residents.length === 0 ? (
                    <EmptyState
                      title="No resident accounts"
                      description="There are no resident rice accounts in this workspace."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-180 text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
                            <th className="px-3 py-3 font-bold">Resident</th>
                            <th className="px-3 py-3 font-bold">Membership</th>
                            <th className="px-3 py-3 text-right font-bold">
                              Balance (bowls)
                            </th>
                            <th className="px-3 py-3 text-right font-bold">
                              Approx. kg
                            </th>
                            <th className="px-3 py-3 text-right font-bold">
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {residents.map((resident) => (
                            <tr
                              key={resident.membershipId}
                              className="hover:bg-slate-50"
                            >
                              <td className="px-3 py-4">
                                <p className="font-bold text-slate-800">
                                  {resident.user?.name || "Resident"}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {resident.user?.email || ""}
                                </p>
                              </td>
                              <td className="px-3 py-4 text-slate-600">
                                {resident.membershipStatus}
                              </td>
                              <td className="px-3 py-4 text-right font-bold tabular-nums text-slate-800">
                                {number(resident.balanceBowls).toFixed(2)}
                              </td>
                              <td className="px-3 py-4 text-right tabular-nums text-slate-600">
                                {number(resident.balanceKg).toFixed(3)}
                              </td>
                              <td className="px-3 py-4 text-right">
                                <StatusBadge status={resident.riceStatus} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <p className="mt-4 text-xs leading-5 text-slate-400">
                    A negative balance is automatically marked OWED. A
                    non-negative balance at or below the workspace threshold is
                    LOW. A balance above the threshold is SUFFICIENT.
                  </p>
                </section>
              )}

              {activeTab === "transactions" && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <SectionTitle
                    title="Rice transaction history"
                    description="Original transactions and adjustment records are preserved."
                  />

                  {transactions.length === 0 ? (
                    <EmptyState
                      title="No rice transactions"
                      description="Transactions will appear here after rice deposits or consumption are recorded."
                    />
                  ) : (
                    <div className="space-y-3">
                      {transactions.map((transaction) => {
                        const isRoot =
                          !transaction.originalTransactionId &&
                          ["DEPOSIT", "CONSUMPTION"].includes(transaction.type);

                        const relatedAdjustments = transactions.filter(
                          (item) =>
                            item.originalTransactionId === transaction.id,
                        );

                        const effectiveAmount = isRoot
                          ? effectiveSignedBowls(transaction, transactions)
                          : number(transaction.signedBowls);

                        const isCorrectionOpen =
                          correctionTarget === transaction.id;

                        return (
                          <div
                            key={transaction.id}
                            className="rounded-2xl border border-slate-200 p-4"
                          >
                            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                              <div className="flex min-w-0 items-start gap-3">
                                <div
                                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                    number(transaction.signedBowls) >= 0
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {transaction.type === "ADJUSTMENT" ? (
                                    <RefreshCw size={18} />
                                  ) : number(transaction.signedBowls) >= 0 ? (
                                    <ArrowDownCircle size={18} />
                                  ) : (
                                    <ArrowUpCircle size={18} />
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <p className="font-bold text-slate-800">
                                    {transaction.resident?.name || "Resident"}
                                  </p>
                                  <p className="mt-1 text-xs text-slate-500">
                                    {transaction.type}
                                    {transaction.session
                                      ? ` · ${transaction.session}`
                                      : ""}
                                    {" · "}
                                    {formatDate(transaction.transactionDate)}
                                  </p>
                                  {transaction.description && (
                                    <p className="mt-1 text-xs text-slate-500">
                                      {transaction.description}
                                    </p>
                                  )}
                                  {transaction.correctionReason && (
                                    <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                      <strong>Reason:</strong>{" "}
                                      {transaction.correctionReason}
                                    </p>
                                  )}
                                  {transaction.originalTransactionId && (
                                    <p className="mt-1 text-xs text-slate-400">
                                      Adjustment of original transaction
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 lg:justify-end">
                                <div className="text-left lg:text-right">
                                  <p
                                    className={`text-sm font-bold tabular-nums ${
                                      number(transaction.signedBowls) >= 0
                                        ? "text-emerald-700"
                                        : "text-amber-700"
                                    }`}
                                  >
                                    {number(transaction.signedBowls) > 0
                                      ? "+"
                                      : ""}
                                    {quantity(transaction.signedBowls)}
                                  </p>
                                  {isRoot && relatedAdjustments.length > 0 && (
                                    <p className="mt-1 text-xs text-slate-500">
                                      Effective: {effectiveAmount.toFixed(2)}{" "}
                                      bowls
                                    </p>
                                  )}
                                </div>

                                {isRoot && (canWrite || canCorrect) && (
                                  <button
                                    type="button"
                                    onClick={() => openCorrection(transaction)}
                                    className="inline-flex items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-800 transition hover:bg-cyan-100"
                                  >
                                    <RefreshCw size={14} />
                                    {isReopened
                                      ? "Historical correction"
                                      : "Adjust"}
                                  </button>
                                )}
                              </div>
                            </div>

                            {isCorrectionOpen && (
                              <form
                                onSubmit={submitCorrection}
                                className="mt-4 rounded-xl border border-cyan-200 bg-cyan-50/60 p-4"
                              >
                                <p className="text-sm font-bold text-slate-800">
                                  {isReopened
                                    ? "Correct historical transaction"
                                    : "Adjust rice transaction"}
                                </p>
                                <p className="mt-1 text-xs leading-5 text-slate-500">
                                  Enter the corrected total signed quantity, not
                                  the difference. Deposits must remain positive
                                  and consumption must remain negative.
                                </p>

                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                  <Field
                                    label="Corrected signed bowls"
                                    hint="Use half-bowl increments. Example: 2.00 or -1.50."
                                  >
                                    <input
                                      required
                                      type="number"
                                      step="0.5"
                                      value={
                                        correctionForm.correctedSignedBowls
                                      }
                                      onChange={(event) =>
                                        setCorrectionForm((current) => ({
                                          ...current,
                                          correctedSignedBowls:
                                            event.target.value,
                                        }))
                                      }
                                      className={inputClass()}
                                    />
                                  </Field>

                                  <Field label="Correction reason">
                                    <input
                                      required
                                      minLength={5}
                                      maxLength={500}
                                      value={correctionForm.reason}
                                      onChange={(event) =>
                                        setCorrectionForm((current) => ({
                                          ...current,
                                          reason: event.target.value,
                                        }))
                                      }
                                      placeholder="Explain the correction"
                                      className={inputClass()}
                                    />
                                  </Field>
                                </div>

                                <div className="mt-4 flex flex-wrap justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setCorrectionTarget(null)}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={correctionMutation.isPending}
                                    className="rounded-xl bg-cyan-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-cyan-800 disabled:opacity-50"
                                  >
                                    {correctionMutation.isPending
                                      ? "Saving..."
                                      : "Save correction"}
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
