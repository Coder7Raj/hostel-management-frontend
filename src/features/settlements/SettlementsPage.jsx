import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Coins,
  FileCheck2,
  LoaderCircle,
  RefreshCw,
  Scale,
  ShieldAlert,
  UserRound,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { useWorkspace } from "../../contexts/useWorkspace";
import { api } from "../../lib/api";

function getToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function money(value) {
  return `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function number(value, digits = 2) {
  return Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

function formatDate(value) {
  if (!value) return "—";

  const dateOnly =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value
      : new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Dhaka",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(value));

  const date = new Date(`${dateOnly}T12:00:00+06:00`);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
}

function monthName(cycle) {
  if (!cycle) return "Select a monthly cycle";

  return new Date(cycle.year, cycle.month - 1, 1).toLocaleDateString("en-BD", {
    month: "long",
    year: "numeric",
  });
}

function unwrapList(value, keys = []) {
  if (Array.isArray(value)) return value;

  for (const key of keys) {
    if (Array.isArray(value?.[key])) return value[key];
  }

  if (value?.data) return unwrapList(value.data, keys);

  return [];
}

function StatusBadge({ status }) {
  const styles = {
    PENDING: "bg-amber-50 text-amber-700",
    IN_PROGRESS: "bg-blue-50 text-blue-700",
    COMPLETED: "bg-emerald-50 text-emerald-700",
    OPEN: "bg-emerald-50 text-emerald-700",
    DRAFT: "bg-slate-100 text-slate-600",
    CLOSED: "bg-slate-100 text-slate-600",
    REOPENED: "bg-orange-50 text-orange-700",
    READY_FOR_REVIEW: "bg-violet-50 text-violet-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {(status || "UNKNOWN").replaceAll("_", " ")}
    </span>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-xs text-slate-400">{hint}</span>
      )}
    </label>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-3 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";

function SummaryCard({ label, value, icon: Icon, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
          <Icon size={19} />
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
      {description && (
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      )}
    </div>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center">
      <FileCheck2 className="mx-auto text-slate-400" size={30} />
      <p className="mt-3 font-semibold text-slate-700">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

function BalancePanel({ settlement }) {
  const moneyBalance = Number(settlement.moneyBalance || 0);
  const riceBalance = Number(settlement.riceBalanceBowls || 0);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Wallet size={16} />
          Money balance
        </div>
        <p
          className={`mt-2 text-xl font-bold ${
            moneyBalance > 0
              ? "text-emerald-700"
              : moneyBalance < 0
                ? "text-rose-700"
                : "text-slate-800"
          }`}
        >
          {money(moneyBalance)}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {moneyBalance > 0
            ? "Hostel owes the resident"
            : moneyBalance < 0
              ? "Resident owes the hostel"
              : "No outstanding money balance"}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Scale size={16} />
          Rice balance
        </div>
        <p
          className={`mt-2 text-xl font-bold ${
            riceBalance > 0
              ? "text-emerald-700"
              : riceBalance < 0
                ? "text-rose-700"
                : "text-slate-800"
          }`}
        >
          {number(riceBalance)} bowls
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {riceBalance > 0
            ? "Hostel owes rice to the resident"
            : riceBalance < 0
              ? "Resident owes rice to the hostel"
              : "No outstanding rice balance"}
        </p>
      </div>
    </div>
  );
}

function SettlementCard({
  item,
  onConfigure,
  onConfirm,
  configuring,
  confirming,
}) {
  const resident = item.resident || item.membership?.user || {};
  const [riceMethod, setRiceMethod] = useState(item.riceMethod || "PHYSICAL");
  const [riceSettledBowls, setRiceSettledBowls] = useState(
    String(Math.abs(Number(item.riceBalanceBowls || 0))),
  );
  const [ricePricePerKg, setRicePricePerKg] = useState(
    item.ricePricePerKg || "",
  );
  const [configureNotes, setConfigureNotes] = useState(item.notes || "");
  const [transactionDate, setTransactionDate] = useState(getToday());
  const [proofFileId, setProofFileId] = useState("");
  const [confirmNotes, setConfirmNotes] = useState("");

  const riceKg = Math.abs(Number(item.riceBalanceBowls || 0)) / 4;
  const cashEstimate = riceKg * Number(ricePricePerKg || 0);

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <UserRound size={20} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-bold text-slate-900">
              {resident.name || "Resident"}
            </h3>
            <p className="truncate text-xs text-slate-500">
              {resident.email || "No email available"}
            </p>
          </div>
        </div>
        <StatusBadge status={item.status} />
      </div>

      <div className="space-y-5 p-5">
        <div className="grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
          <p>
            Official leaving date:{" "}
            <strong className="text-slate-700">
              {formatDate(item.membership?.officialLeavingDate)}
            </strong>
          </p>
          <p>
            Last meal date:{" "}
            <strong className="text-slate-700">
              {formatDate(item.membership?.lastMealDate)}
            </strong>
          </p>
        </div>

        <BalancePanel settlement={item} />

        {item.status === "PENDING" && (
          <form
            className="space-y-4 rounded-xl border border-blue-100 bg-blue-50/40 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              onConfigure(item.id, {
                riceMethod,
                ...(riceMethod === "PHYSICAL"
                  ? { riceSettledBowls }
                  : { ricePricePerKg }),
                notes: configureNotes,
              });
            }}
          >
            <div>
              <h4 className="font-bold text-slate-900">
                Configure rice settlement
              </h4>
              <p className="mt-1 text-xs text-slate-500">
                Outstanding rice: {number(riceKg, 3)} kg (
                {number(Math.abs(Number(item.riceBalanceBowls || 0)))} bowls).
                The settled quantity must match the balance exactly.
              </p>
            </div>

            <Field label="Rice settlement method">
              <select
                className={inputClass}
                value={riceMethod}
                onChange={(event) => setRiceMethod(event.target.value)}
              >
                <option value="PHYSICAL">Return / receive physical rice</option>
                <option value="CASH">Settle rice with cash</option>
              </select>
            </Field>

            {riceMethod === "PHYSICAL" ? (
              <Field
                label="Actual rice settled (bowls)"
                hint="Must exactly match the outstanding rice balance. Use half-bowl increments."
              >
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  step="0.5"
                  value={riceSettledBowls}
                  onChange={(event) => setRiceSettledBowls(event.target.value)}
                  required
                />
              </Field>
            ) : (
              <div className="space-y-3">
                <Field label="Rice price per kg (৳)">
                  <input
                    className={inputClass}
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={ricePricePerKg}
                    onChange={(event) => setRicePricePerKg(event.target.value)}
                    placeholder="e.g. 75"
                    required
                  />
                </Field>
                <div className="rounded-xl bg-white p-3">
                  <p className="text-xs text-slate-500">Estimated cash value</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {money(cashEstimate)}
                  </p>
                  <p className="text-xs text-slate-400">
                    {number(riceKg, 3)} kg × {money(ricePricePerKg || 0)}/kg
                  </p>
                </div>
              </div>
            )}

            <Field label="Configuration notes (optional)">
              <textarea
                className={inputClass}
                rows={2}
                maxLength={1000}
                value={configureNotes}
                onChange={(event) => setConfigureNotes(event.target.value)}
                placeholder="Additional settlement details..."
              />
            </Field>

            <button
              type="submit"
              disabled={configuring}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {configuring ? (
                <LoaderCircle className="animate-spin" size={17} />
              ) : (
                <CheckCircle2 size={17} />
              )}
              Save settlement configuration
            </button>
          </form>
        )}

        {item.status === "IN_PROGRESS" && (
          <form
            className="space-y-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              onConfirm(item.id, {
                transactionDate,
                ...(proofFileId.trim()
                  ? { proofFileId: proofFileId.trim() }
                  : {}),
                ...(confirmNotes.trim() ? { notes: confirmNotes.trim() } : {}),
              });
            }}
          >
            <div>
              <h4 className="font-bold text-slate-900">
                Confirm final settlement
              </h4>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                This will create the final money and rice ledger transactions
                and mark the resident as LEFT. This action should only be
                performed after the actual exchange or payment is complete.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white p-3">
                <p className="text-xs text-slate-500">Rice method</p>
                <p className="mt-1 font-bold text-slate-800">
                  {item.riceMethod === "CASH"
                    ? "Cash settlement"
                    : "Physical rice"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {number(item.riceSettledBowls)} bowls ·{" "}
                  {number(item.riceQuantityKg, 3)} kg
                </p>
                {item.riceMethod === "CASH" && (
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {money(item.riceCashAmount)}
                  </p>
                )}
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="text-xs text-slate-500">
                  Money settlement amount
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {money(item.moneySettledAmount)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {Number(item.moneyBalance) > 0
                    ? "Refund to resident"
                    : Number(item.moneyBalance) < 0
                      ? "Collect from resident"
                      : "No money exchange"}
                </p>
              </div>
            </div>

            <Field label="Settlement transaction date">
              <input
                className={inputClass}
                type="date"
                value={transactionDate}
                onChange={(event) => setTransactionDate(event.target.value)}
                required
              />
            </Field>

            <Field
              label="Proof attachment ID (optional)"
              hint="Enter an existing SETTLEMENT_PROOF attachment UUID, if one has already been uploaded."
            >
              <input
                className={inputClass}
                value={proofFileId}
                onChange={(event) => setProofFileId(event.target.value)}
                placeholder="Attachment UUID"
              />
            </Field>

            <Field label="Confirmation notes (optional)">
              <textarea
                className={inputClass}
                rows={2}
                maxLength={1000}
                value={confirmNotes}
                onChange={(event) => setConfirmNotes(event.target.value)}
                placeholder="Payment reference or handover details..."
              />
            </Field>

            <button
              type="submit"
              disabled={confirming || !transactionDate}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {confirming ? (
                <LoaderCircle className="animate-spin" size={17} />
              ) : (
                <CheckCircle2 size={17} />
              )}
              Confirm and complete settlement
            </button>
          </form>
        )}

        {item.status === "COMPLETED" && (
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
            <div className="flex items-center gap-2 font-bold text-emerald-800">
              <CheckCircle2 size={18} />
              Settlement completed
            </div>
            <div className="mt-2 grid gap-1 text-xs text-emerald-800 sm:grid-cols-2">
              <p>Confirmed: {formatDate(item.confirmedAt)}</p>
              <p>Rice method: {item.riceMethod || "—"}</p>
            </div>
            {item.notes && (
              <p className="mt-2 text-xs text-emerald-700">
                Notes: {item.notes}
              </p>
            )}
            {item.proofFileId && (
              <p className="mt-1 break-all text-xs text-emerald-700">
                Proof ID: {item.proofFileId}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export default function SettlementsPage() {
  const queryClient = useQueryClient();
  const { selectedWorkspaceId, selectedWorkspace } = useWorkspace();

  const isMainAdmin = (selectedWorkspace?.roles || []).includes("MAIN_ADMIN");

  const [requestedCycleId, setRequestedCycleId] = useState("");
  const [selectedMembershipId, setSelectedMembershipId] = useState("");
  const [search, setSearch] = useState("");

  const cyclesQuery = useQuery({
    queryKey: ["monthly-cycles", selectedWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/monthly-cycles`,
      );
      return unwrapList(response.data, ["cycles", "items"]);
    },
    enabled: Boolean(selectedWorkspaceId && isMainAdmin),
  });

  const cycles = cyclesQuery.data || [];

  const selectedCycle = useMemo(() => {
    return (
      cycles.find((cycle) => cycle.id === requestedCycleId) ||
      cycles.find((cycle) => cycle.status === "OPEN") ||
      null
    );
  }, [cycles, requestedCycleId]);

  useEffect(() => {
    if (!requestedCycleId && cycles.length) {
      const openCycle = cycles.find((cycle) => cycle.status === "OPEN");
      if (openCycle) setRequestedCycleId(openCycle.id);
    }
  }, [cycles, requestedCycleId]);

  const cycleId = selectedCycle?.id || "";

  const membersQuery = useQuery({
    queryKey: ["workspace-members", selectedWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/members`,
      );
      return unwrapList(response.data, ["members", "items"]);
    },
    enabled: Boolean(selectedWorkspaceId && isMainAdmin),
  });

  const members = membersQuery.data || [];

  const settlementsQuery = useQuery({
    queryKey: ["resident-settlements", selectedWorkspaceId, cycleId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/settlements/${cycleId}`,
      );
      return unwrapList(response.data, ["settlements", "items"]);
    },
    enabled: Boolean(selectedWorkspaceId && cycleId && isMainAdmin),
  });

  const settlements = settlementsQuery.data || [];

  const settlementMembershipIds = useMemo(
    () => new Set(settlements.map((item) => item.membershipId)),
    [settlements],
  );

  const eligibleResidents = useMemo(() => {
    const term = search.trim().toLowerCase();

    return members.filter((member) => {
      const membership = member.membership || member;
      const user = member.user || membership.user || {};
      const status = membership.status || member.status;

      if (!["ACTIVE", "LEFT"].includes(status)) return false;
      if (!membership.officialLeavingDate || !membership.lastMealDate) {
        return false;
      }
      if (settlementMembershipIds.has(membership.id || member.id)) return false;

      const searchable = `${user.name || ""} ${user.email || ""}`.toLowerCase();
      return !term || searchable.includes(term);
    });
  }, [members, search, settlementMembershipIds]);

  const invalidateSettlements = () => {
    queryClient.invalidateQueries({
      queryKey: ["resident-settlements", selectedWorkspaceId, cycleId],
    });
    queryClient.invalidateQueries({
      queryKey: ["workspace-members", selectedWorkspaceId],
    });
  };

  const prepareMutation = useMutation({
    mutationFn: async (membershipId) => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/settlements/${cycleId}/prepare`,
        { membershipId },
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success("Resident settlement prepared.");
      setSelectedMembershipId("");
      invalidateSettlements();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const configureMutation = useMutation({
    mutationFn: async ({ settlementId, payload }) => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/settlements/${cycleId}/${settlementId}/configure`,
        payload,
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success("Settlement configuration saved.");
      invalidateSettlements();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const confirmMutation = useMutation({
    mutationFn: async ({ settlementId, payload }) => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/settlements/${cycleId}/${settlementId}/confirm`,
        payload,
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success("Settlement completed. Resident is now marked as LEFT.");
      invalidateSettlements();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const pendingCount = settlements.filter(
    (item) => item.status === "PENDING",
  ).length;
  const inProgressCount = settlements.filter(
    (item) => item.status === "IN_PROGRESS",
  ).length;
  const completedCount = settlements.filter(
    (item) => item.status === "COMPLETED",
  ).length;

  const isLoading =
    cyclesQuery.isLoading ||
    membersQuery.isLoading ||
    (Boolean(cycleId) && settlementsQuery.isLoading);

  if (!isMainAdmin) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <div className="flex items-center gap-3 text-amber-800">
          <ShieldAlert size={22} />
          <h2 className="font-bold">Main Admin access required</h2>
        </div>
        <p className="mt-2 text-sm leading-6 text-amber-700">
          Resident settlements are restricted to the Main Admin of this
          workspace.
        </p>
      </div>
    );
  }

  if (!selectedWorkspaceId) {
    return (
      <EmptyState
        title="No workspace selected"
        description="Select or create a workspace before managing resident settlements."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-600">
            <FileCheck2 size={17} />
            Final account clearance
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Resident Settlements
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
            Review a departing resident's final money and rice balances,
            configure the settlement, and complete their account clearance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            cyclesQuery.refetch();
            membersQuery.refetch();
            if (cycleId) settlementsQuery.refetch();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <Field label="Monthly cycle">
            <select
              className={inputClass}
              value={cycleId}
              onChange={(event) => setRequestedCycleId(event.target.value)}
              disabled={cyclesQuery.isLoading || !cycles.length}
            >
              <option value="">Select an OPEN cycle</option>
              {cycles.map((cycle) => (
                <option key={cycle.id} value={cycle.id}>
                  {monthName(cycle)} — {cycle.status}
                </option>
              ))}
            </select>
          </Field>
          {selectedCycle && <StatusBadge status={selectedCycle.status} />}
        </div>

        {selectedCycle?.status !== "OPEN" && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
            <AlertCircle className="mt-0.5 shrink-0" size={16} />
            Settlements can only be prepared, configured, and confirmed while
            the selected monthly cycle is OPEN.
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total settlements"
          value={settlements.length}
          icon={FileCheck2}
          description="For the selected cycle"
        />
        <SummaryCard
          label="Pending"
          value={pendingCount}
          icon={Clock3}
          description="Awaiting configuration"
        />
        <SummaryCard
          label="In progress"
          value={inProgressCount}
          icon={Wallet}
          description="Awaiting final confirmation"
        />
        <SummaryCard
          label="Completed"
          value={completedCount}
          icon={CheckCircle2}
          description="Final accounts cleared"
        />
      </div>

      {cycleId && selectedCycle?.status === "OPEN" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Prepare a resident settlement
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Select a resident whose official leaving date and last meal date
              have been recorded.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <Field label="Find resident">
              <input
                className={inputClass}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or email..."
              />
            </Field>

            <Field label="Eligible resident">
              <select
                className={inputClass}
                value={selectedMembershipId}
                onChange={(event) =>
                  setSelectedMembershipId(event.target.value)
                }
              >
                <option value="">Choose a resident</option>
                {eligibleResidents.map((member) => {
                  const membership = member.membership || member;
                  const user = member.user || membership.user || {};
                  const membershipId = membership.id || member.id;

                  return (
                    <option key={membershipId} value={membershipId}>
                      {user.name || "Resident"} — {user.email || membershipId}
                    </option>
                  );
                })}
              </select>
            </Field>

            <button
              type="button"
              disabled={!selectedMembershipId || prepareMutation.isPending}
              onClick={() => {
                if (
                  window.confirm(
                    "Prepare this resident's final money and rice balances for settlement?",
                  )
                ) {
                  prepareMutation.mutate(selectedMembershipId);
                }
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {prepareMutation.isPending ? (
                <LoaderCircle className="animate-spin" size={17} />
              ) : (
                <Coins size={17} />
              )}
              Prepare
            </button>
          </div>

          {!membersQuery.isLoading && eligibleResidents.length === 0 && (
            <p className="mt-3 text-xs text-slate-500">
              No eligible residents found. Check that a resident has a leaving
              date and last meal date, and does not already have an active
              settlement in this cycle.
            </p>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Settlement records
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Review pending, in-progress, and completed settlements.
            </p>
          </div>
          {selectedCycle && (
            <span className="text-xs font-semibold text-slate-500">
              {monthName(selectedCycle)}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
            <LoaderCircle className="mr-2 animate-spin" size={18} />
            Loading settlement data...
          </div>
        ) : settlementsQuery.isError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
            {getError(settlementsQuery.error)}
          </div>
        ) : !cycleId ? (
          <EmptyState
            title="No monthly cycle selected"
            description="Create and open a monthly cycle before preparing resident settlements."
          />
        ) : settlements.length === 0 ? (
          <EmptyState
            title="No settlements yet"
            description="Choose an eligible departing resident above and prepare their final account."
          />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {settlements.map((item) => (
              <SettlementCard
                key={item.id}
                item={item}
                configuring={configureMutation.isPending}
                confirming={confirmMutation.isPending}
                onConfigure={(settlementId, payload) =>
                  configureMutation.mutate({ settlementId, payload })
                }
                onConfirm={(settlementId, payload) => {
                  if (
                    window.confirm(
                      "Confirm this final settlement? This will create the final ledger entries and mark the resident as LEFT.",
                    )
                  ) {
                    confirmMutation.mutate({ settlementId, payload });
                  }
                }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
