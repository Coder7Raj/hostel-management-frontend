import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarDays,
  CircleDollarSign,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  ShoppingBasket,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useWorkspace } from "../../contexts/useWorkspace";
import { api } from "../../lib/api";

const EXPENSE_CATEGORIES = [
  { value: "AUNTY", label: "Aunty bill" },
  { value: "WOOD", label: "Wood bill" },
  { value: "DETERGENT", label: "Detergent" },
  { value: "OTHER", label: "Other" },
];

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "market", label: "Market entries" },
  { value: "expenses", label: "Shared expenses" },
  { value: "ledger", label: "Money ledger" },
];

function getToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function toDhakaDate(value) {
  if (!value) return "";

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(`${toDhakaDate(value)}T12:00:00+06:00`);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
}

function money(value) {
  const amount = Number(value || 0);

  return `৳${amount.toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function monthName(cycle) {
  if (!cycle) return "Select a monthly cycle";

  return new Date(cycle.year, cycle.month - 1, 1).toLocaleDateString("en-BD", {
    month: "long",
    year: "numeric",
  });
}

function StatusBadge({ status }) {
  const styles = {
    OPEN: "bg-emerald-50 text-emerald-700",
    DRAFT: "bg-slate-100 text-slate-600",
    READY_FOR_REVIEW: "bg-amber-50 text-amber-700",
    CLOSED: "bg-blue-50 text-blue-700",
    REOPENED: "bg-orange-50 text-orange-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status || "UNKNOWN"}
    </span>
  );
}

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
      <Receipt className="mx-auto text-slate-400" size={30} />
      <p className="mt-3 font-semibold text-slate-700">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-3 focus:ring-blue-100";

function SectionHeading({ title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

function CorrectionBadge({ revision, reason, correctedAt }) {
  if (!revision || revision <= 0) return null;

  return (
    <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2">
      <p className="text-xs font-bold text-amber-800">
        Corrected · Revision {revision}
      </p>
      {reason && (
        <p className="mt-1 text-xs text-amber-700">Reason: {reason}</p>
      )}
      {correctedAt && (
        <p className="mt-1 text-[11px] text-amber-600">
          {formatDate(correctedAt)}
        </p>
      )}
    </div>
  );
}

export default function FinancePage() {
  const queryClient = useQueryClient();
  const { selectedWorkspaceId, selectedWorkspace } = useWorkspace();

  const roles = selectedWorkspace?.roles || [];
  const canManage = roles.includes("MEAL_MANAGER");
  const isMainAdmin = roles.includes("MAIN_ADMIN");

  const [requestedCycleId, setRequestedCycleId] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  const [marketForm, setMarketForm] = useState({
    title: "",
    description: "",
    amount: "",
    purchaseDate: getToday(),
  });

  const [expenseForm, setExpenseForm] = useState({
    category: "AUNTY",
    title: "",
    description: "",
    totalAmount: "",
    expenseDate: getToday(),
  });

  const [transactionForm, setTransactionForm] = useState({
    membershipId: "",
    type: "DEPOSIT",
    amount: "",
    transactionDate: getToday(),
    description: "",
  });

  const [adjustmentTarget, setAdjustmentTarget] = useState("");
  const [adjustmentForm, setAdjustmentForm] = useState({
    signedAmount: "",
    transactionDate: getToday(),
    reason: "",
  });

  const [marketCorrectionTarget, setMarketCorrectionTarget] = useState("");
  const [marketCorrectionForm, setMarketCorrectionForm] = useState({
    title: "",
    description: "",
    amount: "",
    purchaseDate: getToday(),
    reason: "",
  });

  const [expenseCorrectionTarget, setExpenseCorrectionTarget] = useState("");
  const [expenseCorrectionForm, setExpenseCorrectionForm] = useState({
    category: "AUNTY",
    title: "",
    description: "",
    totalAmount: "",
    expenseDate: getToday(),
    reason: "",
  });

  const cyclesQuery = useQuery({
    queryKey: ["monthly-cycles", selectedWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/monthly-cycles`,
      );
      return response.data.data || [];
    },
    enabled: Boolean(selectedWorkspaceId),
  });

  const cycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);

  const selectedCycleId = useMemo(() => {
    if (cycles.some((cycle) => cycle.id === requestedCycleId)) {
      return requestedCycleId;
    }

    return (
      (cycles.find((cycle) => cycle.status === "OPEN") || cycles[0])?.id || ""
    );
  }, [cycles, requestedCycleId]);

  const selectedCycle = useMemo(
    () => cycles.find((cycle) => cycle.id === selectedCycleId) || null,
    [cycles, selectedCycleId],
  );

  const isOpen = selectedCycle?.status === "OPEN";
  const isReopened = selectedCycle?.status === "REOPENED";
  const canWrite = canManage && isOpen;
  const canHistoricalCorrect = canManage || isMainAdmin;

  const financeBase = selectedWorkspaceId
    ? `/workspaces/${selectedWorkspaceId}/finance/${selectedCycleId}`
    : "";

  const expenseBase = selectedWorkspaceId
    ? `/workspaces/${selectedWorkspaceId}/expenses/${selectedCycleId}`
    : "";

  const marketQuery = useQuery({
    queryKey: ["market-entries", selectedWorkspaceId, selectedCycleId],
    queryFn: async () => {
      const response = await api.get(`${financeBase}/market-entries`);
      return response.data.data;
    },
    enabled: Boolean(selectedWorkspaceId && selectedCycleId),
  });

  const ledgerQuery = useQuery({
    queryKey: ["money-ledger", selectedWorkspaceId, selectedCycleId],
    queryFn: async () => {
      const response = await api.get(`${financeBase}/money-transactions`);
      return response.data.data;
    },
    enabled: Boolean(selectedWorkspaceId && selectedCycleId),
  });

  const expensesQuery = useQuery({
    queryKey: ["shared-expenses", selectedWorkspaceId, selectedCycleId],
    queryFn: async () => {
      const response = await api.get(expenseBase);
      return response.data.data;
    },
    enabled: Boolean(selectedWorkspaceId && selectedCycleId),
  });

  const marketData = marketQuery.data;
  const ledgerData = ledgerQuery.data;
  const expensesData = expensesQuery.data;

  const residents = ledgerData?.residents || [];
  const transactions = ledgerData?.transactions || [];
  const marketEntries = marketData?.entries || [];
  const expenses = expensesData?.expenses || [];

  const marketTotal = marketData?.totalMarketExpense || "0.00";
  const expenseTotal = expensesData?.summary?.totalExpenses || "0.00";

  const refreshAll = () => {
    queryClient.invalidateQueries({
      queryKey: ["market-entries", selectedWorkspaceId, selectedCycleId],
    });
    queryClient.invalidateQueries({
      queryKey: ["money-ledger", selectedWorkspaceId, selectedCycleId],
    });
    queryClient.invalidateQueries({
      queryKey: ["shared-expenses", selectedWorkspaceId, selectedCycleId],
    });
  };

  // Create market entry
  const marketMutation = useMutation({
    mutationFn: async (payload) => {
      const response = await api.post(`${financeBase}/market-entries`, payload);
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Market entry recorded.");
      setMarketForm({
        title: "",
        description: "",
        amount: "",
        purchaseDate: getToday(),
      });
      refreshAll();
    },
    onError: (error) => toast.error(getError(error)),
  });

  // Create shared expense
  const expenseMutation = useMutation({
    mutationFn: async (payload) => {
      const response = await api.post(expenseBase, payload);
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Shared expense recorded and allocated.");
      setExpenseForm({
        category: "AUNTY",
        title: "",
        description: "",
        totalAmount: "",
        expenseDate: getToday(),
      });
      refreshAll();
    },
    onError: (error) => toast.error(getError(error)),
  });

  // Create deposit or withdrawal
  const transactionMutation = useMutation({
    mutationFn: async (payload) => {
      const response = await api.post(
        `${financeBase}/money-transactions`,
        payload,
      );
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Money transaction recorded.");
      setTransactionForm({
        membershipId: "",
        type: "DEPOSIT",
        amount: "",
        transactionDate: getToday(),
        description: "",
      });
      refreshAll();
    },
    onError: (error) => toast.error(getError(error)),
  });

  // Append a money adjustment. Original transaction remains unchanged.
  const adjustmentMutation = useMutation({
    mutationFn: async ({ transactionId, payload }) => {
      const response = await api.post(
        `${financeBase}/money-transactions/${transactionId}/adjustments`,
        payload,
      );
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Money adjustment recorded.");
      setAdjustmentTarget("");
      setAdjustmentForm({
        signedAmount: "",
        transactionDate: getToday(),
        reason: "",
      });
      refreshAll();
    },
    onError: (error) => toast.error(getError(error)),
  });

  // Historical market entry correction
  const marketCorrectionMutation = useMutation({
    mutationFn: async ({ entryId, payload }) => {
      const response = await api.patch(
        `${financeBase}/market-entries/${entryId}/historical-corrections`,
        payload,
      );
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Historical market entry corrected.");
      setMarketCorrectionTarget("");
      refreshAll();
    },
    onError: (error) => toast.error(getError(error)),
  });

  // Historical shared expense correction
  const expenseCorrectionMutation = useMutation({
    mutationFn: async ({ expenseId, payload }) => {
      const response = await api.patch(
        `${expenseBase}/${expenseId}/historical-corrections`,
        payload,
      );
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Historical shared expense corrected.");
      setExpenseCorrectionTarget("");
      refreshAll();
    },
    onError: (error) => toast.error(getError(error)),
  });

  function submitMarket(event) {
    event.preventDefault();

    if (!marketForm.title.trim() || Number(marketForm.amount) <= 0) {
      toast.error("Enter a title and a valid amount.");
      return;
    }

    marketMutation.mutate({
      title: marketForm.title.trim(),
      description: marketForm.description.trim() || undefined,
      amount: marketForm.amount,
      purchaseDate: marketForm.purchaseDate,
    });
  }

  function submitExpense(event) {
    event.preventDefault();

    if (!expenseForm.title.trim() || Number(expenseForm.totalAmount) <= 0) {
      toast.error("Enter a title and a valid amount.");
      return;
    }

    expenseMutation.mutate({
      category: expenseForm.category,
      title: expenseForm.title.trim(),
      description: expenseForm.description.trim() || undefined,
      totalAmount: expenseForm.totalAmount,
      expenseDate: expenseForm.expenseDate,
    });
  }

  function submitTransaction(event) {
    event.preventDefault();

    if (!transactionForm.membershipId || Number(transactionForm.amount) <= 0) {
      toast.error("Select a resident and enter a valid amount.");
      return;
    }

    transactionMutation.mutate({
      membershipId: transactionForm.membershipId,
      type: transactionForm.type,
      amount: transactionForm.amount,
      transactionDate: transactionForm.transactionDate,
      description: transactionForm.description.trim() || undefined,
    });
  }

  function submitAdjustment(event) {
    event.preventDefault();

    const amount = Number(adjustmentForm.signedAmount);

    if (
      !adjustmentTarget ||
      !Number.isFinite(amount) ||
      amount === 0 ||
      !adjustmentForm.reason.trim() ||
      adjustmentForm.reason.trim().length < 5
    ) {
      toast.error(
        "Enter a non-zero amount and a reason of at least 5 characters.",
      );
      return;
    }

    adjustmentMutation.mutate({
      transactionId: adjustmentTarget,
      payload: {
        signedAmount: adjustmentForm.signedAmount,
        transactionDate: adjustmentForm.transactionDate,
        reason: adjustmentForm.reason.trim(),
      },
    });
  }

  function submitMarketCorrection(event) {
    event.preventDefault();

    if (
      !marketCorrectionTarget ||
      !marketCorrectionForm.title.trim() ||
      !Number.isFinite(Number(marketCorrectionForm.amount)) ||
      Number(marketCorrectionForm.amount) <= 0 ||
      marketCorrectionForm.reason.trim().length < 5
    ) {
      toast.error("Complete the correction fields and provide a reason.");
      return;
    }

    marketCorrectionMutation.mutate({
      entryId: marketCorrectionTarget,
      payload: {
        title: marketCorrectionForm.title.trim(),
        description: marketCorrectionForm.description.trim() || null,
        amount: marketCorrectionForm.amount,
        purchaseDate: marketCorrectionForm.purchaseDate,
        reason: marketCorrectionForm.reason.trim(),
      },
    });
  }

  function submitExpenseCorrection(event) {
    event.preventDefault();

    if (
      !expenseCorrectionTarget ||
      !expenseCorrectionForm.title.trim() ||
      !Number.isFinite(Number(expenseCorrectionForm.totalAmount)) ||
      Number(expenseCorrectionForm.totalAmount) <= 0 ||
      expenseCorrectionForm.reason.trim().length < 5
    ) {
      toast.error("Complete the correction fields and provide a reason.");
      return;
    }

    expenseCorrectionMutation.mutate({
      expenseId: expenseCorrectionTarget,
      payload: {
        category: expenseCorrectionForm.category,
        title: expenseCorrectionForm.title.trim(),
        description: expenseCorrectionForm.description.trim() || null,
        totalAmount: expenseCorrectionForm.totalAmount,
        expenseDate: expenseCorrectionForm.expenseDate,
        reason: expenseCorrectionForm.reason.trim(),
      },
    });
  }

  const isLoading =
    cyclesQuery.isLoading ||
    (Boolean(selectedCycleId) &&
      (marketQuery.isLoading ||
        ledgerQuery.isLoading ||
        expensesQuery.isLoading));

  const isError =
    cyclesQuery.isError ||
    marketQuery.isError ||
    ledgerQuery.isError ||
    expensesQuery.isError;

  if (!selectedWorkspaceId) {
    return (
      <EmptyState
        title="No workspace selected"
        description="Create or select a workspace to manage its finances."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-600">
            <Wallet size={16} />
            Financial management
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Finance & expenses
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Market purchases, shared expenses and resident money accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCycleId}
            onChange={(event) => {
              setRequestedCycleId(event.target.value);
              setAdjustmentTarget("");
              setMarketCorrectionTarget("");
              setExpenseCorrectionTarget("");
            }}
            className={`${inputClass} min-w-52 sm:w-auto`}
            disabled={cyclesQuery.isLoading || cycles.length === 0}
          >
            {cycles.length === 0 && <option value="">No monthly cycles</option>}

            {cycles.map((cycle) => (
              <option key={cycle.id} value={cycle.id}>
                {monthName(cycle)} — {cycle.status}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={refreshAll}
            className="rounded-xl border border-slate-200 bg-white p-3 text-slate-600 transition hover:bg-slate-50"
            title="Refresh financial data"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {/* Selected cycle */}
      {selectedCycle && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <CalendarDays size={19} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">
                {monthName(selectedCycle)}
              </p>
              <p className="text-xs text-slate-500">
                {formatDate(selectedCycle.startsAt)} –{" "}
                {formatDate(selectedCycle.endsAt)}
              </p>
            </div>
          </div>

          <StatusBadge status={selectedCycle.status} />
        </div>
      )}

      {!cyclesQuery.isLoading && cycles.length === 0 && (
        <EmptyState
          title="No monthly cycle exists yet"
          description="Ask the Main Admin to create a monthly cycle before recording financial data."
        />
      )}

      {selectedCycle && !isOpen && !isReopened && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold">This cycle is not open</p>
            <p className="mt-1 text-sm text-amber-800">
              Financial records are read-only. Normal entries and adjustments
              require an OPEN cycle.
            </p>
          </div>
        </div>
      )}

      {selectedCycle && isReopened && (
        <div className="flex items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-orange-900">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold">Historical correction mode</p>
            <p className="mt-1 text-sm text-orange-800">
              This cycle has been reopened. Authorized managers can correct
              historical market entries and shared expenses. Original records
              are preserved.
            </p>
          </div>
        </div>
      )}

      {selectedCycle && !canManage && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          You have read-only access to normal financial operations. Only the
          assigned Meal Manager can record market entries, money transactions
          and shared expenses.
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>Some financial data could not be loaded.</span>
          <button
            type="button"
            onClick={() => {
              cyclesQuery.refetch();
              marketQuery.refetch();
              ledgerQuery.refetch();
              expensesQuery.refetch();
            }}
            className="font-bold underline"
          >
            Retry
          </button>
        </div>
      )}

      {selectedCycle && (
        <>
          {/* Summary cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Market purchases"
              value={money(marketTotal)}
              icon={ShoppingBasket}
              description={`${marketData?.count || 0} market entries`}
            />

            <SummaryCard
              label="Shared expenses"
              value={money(expenseTotal)}
              icon={Receipt}
              description={`${expensesData?.summary?.expenseCount || 0} expenses`}
            />

            <SummaryCard
              label="Residents"
              value={String(residents.length)}
              icon={Users}
              description="With account activity or membership"
            />

            <SummaryCard
              label="Money transactions"
              value={String(transactions.length)}
              icon={CircleDollarSign}
              description="Deposits, withdrawals and adjustments"
            />
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setActiveTab(tab.value)}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === tab.value
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading financial records...
            </div>
          ) : (
            <>
              {/* OVERVIEW */}
              {activeTab === "overview" && (
                <div className="grid gap-6 xl:grid-cols-2">
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <SectionHeading
                      title="Expense breakdown"
                      description="Shared expenses by category"
                    />

                    <div className="space-y-4">
                      {EXPENSE_CATEGORIES.map((category) => {
                        const amount =
                          expensesData?.summary?.categoryTotals?.[
                            category.value
                          ] || "0.00";

                        return (
                          <div
                            key={category.value}
                            className="flex items-center justify-between gap-3"
                          >
                            <span className="text-sm font-medium text-slate-600">
                              {category.label}
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                              {money(amount)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 border-t border-slate-100 pt-4">
                      <div className="flex justify-between">
                        <span className="text-sm font-bold text-slate-700">
                          Total shared expenses
                        </span>
                        <span className="text-base font-bold text-slate-900">
                          {money(expenseTotal)}
                        </span>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <SectionHeading
                      title="Recent money transactions"
                      description="Latest account activity in this cycle"
                      action={
                        <button
                          type="button"
                          onClick={() => setActiveTab("ledger")}
                          className="text-xs font-bold text-blue-600 hover:text-blue-700"
                        >
                          View ledger
                        </button>
                      }
                    />

                    {transactions.length === 0 ? (
                      <EmptyState
                        title="No transactions yet"
                        description="Deposits and withdrawals will appear here."
                      />
                    ) : (
                      <div className="space-y-3">
                        {transactions.slice(0, 6).map((transaction) => (
                          <div
                            key={transaction.id}
                            className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="rounded-xl bg-slate-100 p-2 text-slate-600">
                                {Number(transaction.signedAmount) >= 0 ? (
                                  <ArrowDownCircle size={18} />
                                ) : (
                                  <ArrowUpCircle size={18} />
                                )}
                              </div>

                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-slate-800">
                                  {transaction.resident?.name || "Resident"}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {transaction.type} ·{" "}
                                  {formatDate(transaction.transactionDate)}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`shrink-0 text-sm font-bold ${
                                Number(transaction.signedAmount) >= 0
                                  ? "text-emerald-600"
                                  : "text-red-600"
                              }`}
                            >
                              {Number(transaction.signedAmount) > 0 ? "+" : ""}
                              {money(transaction.signedAmount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
                    <SectionHeading
                      title="Recent market entries"
                      description="Latest purchases recorded by the Meal Manager"
                      action={
                        <button
                          type="button"
                          onClick={() => setActiveTab("market")}
                          className="text-xs font-bold text-blue-600 hover:text-blue-700"
                        >
                          View all
                        </button>
                      }
                    />

                    {marketEntries.length === 0 ? (
                      <EmptyState
                        title="No market entries"
                        description="Market purchases will appear here after they are recorded."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-130 text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 text-xs text-slate-500">
                              <th className="pb-3 font-semibold">Item</th>
                              <th className="pb-3 font-semibold">Date</th>
                              <th className="pb-3 text-right font-semibold">
                                Amount
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {marketEntries.slice(0, 6).map((entry) => (
                              <tr
                                key={entry.id}
                                className="border-b border-slate-50 last:border-0"
                              >
                                <td className="py-3 font-semibold text-slate-800">
                                  {entry.title}
                                </td>
                                <td className="py-3 text-slate-500">
                                  {formatDate(entry.purchaseDate)}
                                </td>
                                <td className="py-3 text-right font-bold text-slate-900">
                                  {money(entry.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* MARKET ENTRIES */}
              {activeTab === "market" && (
                <div className="space-y-6">
                  {canWrite && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <SectionHeading
                        title="Record market purchase"
                        description="Add a purchase made for this monthly cycle."
                      />

                      <form onSubmit={submitMarket} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Purchase title">
                            <input
                              className={inputClass}
                              placeholder="e.g. Today's vegetables"
                              value={marketForm.title}
                              onChange={(event) =>
                                setMarketForm({
                                  ...marketForm,
                                  title: event.target.value,
                                })
                              }
                              maxLength={120}
                              required
                            />
                          </Field>

                          <Field label="Amount (৳)">
                            <input
                              className={inputClass}
                              type="number"
                              min="0.01"
                              step="0.01"
                              placeholder="0.00"
                              value={marketForm.amount}
                              onChange={(event) =>
                                setMarketForm({
                                  ...marketForm,
                                  amount: event.target.value,
                                })
                              }
                              required
                            />
                          </Field>

                          <Field label="Purchase date">
                            <input
                              className={inputClass}
                              type="date"
                              value={marketForm.purchaseDate}
                              min={toDhakaDate(selectedCycle.startsAt)}
                              max={toDhakaDate(selectedCycle.endsAt)}
                              onChange={(event) =>
                                setMarketForm({
                                  ...marketForm,
                                  purchaseDate: event.target.value,
                                })
                              }
                              required
                            />
                          </Field>

                          <Field label="Description (optional)">
                            <input
                              className={inputClass}
                              placeholder="Additional details"
                              value={marketForm.description}
                              onChange={(event) =>
                                setMarketForm({
                                  ...marketForm,
                                  description: event.target.value,
                                })
                              }
                              maxLength={1000}
                            />
                          </Field>
                        </div>

                        <button
                          type="submit"
                          disabled={marketMutation.isPending}
                          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                          <Plus size={17} />
                          {marketMutation.isPending
                            ? "Saving..."
                            : "Record market entry"}
                        </button>
                      </form>
                    </section>
                  )}

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <SectionHeading
                      title="Market purchase history"
                      description={`${marketEntries.length} entries · Total ${money(marketTotal)}`}
                    />

                    {marketEntries.length === 0 ? (
                      <EmptyState
                        title="No market purchases recorded"
                        description="There are no market entries for this cycle."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-175 text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 text-xs text-slate-500">
                              <th className="pb-3 font-semibold">Purchase</th>
                              <th className="pb-3 font-semibold">Date</th>
                              <th className="pb-3 font-semibold">
                                Description
                              </th>
                              <th className="pb-3 text-right font-semibold">
                                Amount
                              </th>
                              <th className="pb-3 text-right font-semibold">
                                Actions
                              </th>
                            </tr>
                          </thead>

                          <tbody>
                            {marketEntries.map((entry) => (
                              <tr
                                key={entry.id}
                                className="border-b border-slate-50 last:border-0"
                              >
                                <td className="py-3 font-semibold text-slate-800">
                                  {entry.title}
                                  <CorrectionBadge
                                    revision={entry.correctionRevision}
                                    reason={entry.correctionReason}
                                    correctedAt={entry.correctedAt}
                                  />
                                </td>

                                <td className="py-3 text-slate-500">
                                  {formatDate(entry.purchaseDate)}
                                </td>

                                <td className="max-w-56 truncate py-3 text-slate-500">
                                  {entry.description || "—"}
                                </td>

                                <td className="py-3 text-right font-bold text-slate-900">
                                  {money(entry.amount)}
                                </td>

                                <td className="py-3 text-right">
                                  {isReopened && canHistoricalCorrect && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setMarketCorrectionTarget(entry.id);
                                        setMarketCorrectionForm({
                                          title: entry.title || "",
                                          description: entry.description || "",
                                          amount: entry.amount || "",
                                          purchaseDate: toDhakaDate(
                                            entry.purchaseDate,
                                          ),
                                          reason: "",
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100"
                                    >
                                      <Pencil size={13} />
                                      Correct
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {marketCorrectionTarget &&
                    isReopened &&
                    canHistoricalCorrect && (
                      <section className="rounded-2xl border border-orange-200 bg-orange-50/40 p-5">
                        <SectionHeading
                          title="Historical market correction"
                          description="The original market entry will be preserved. A new correction revision will be recorded."
                          action={
                            <button
                              type="button"
                              onClick={() => setMarketCorrectionTarget("")}
                              className="rounded-lg p-2 text-slate-500 hover:bg-white"
                              aria-label="Cancel correction"
                            >
                              <X size={18} />
                            </button>
                          }
                        />

                        <form
                          onSubmit={submitMarketCorrection}
                          className="space-y-4"
                        >
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Purchase title">
                              <input
                                className={inputClass}
                                value={marketCorrectionForm.title}
                                onChange={(event) =>
                                  setMarketCorrectionForm({
                                    ...marketCorrectionForm,
                                    title: event.target.value,
                                  })
                                }
                                maxLength={120}
                                required
                              />
                            </Field>

                            <Field label="Corrected amount (৳)">
                              <input
                                className={inputClass}
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={marketCorrectionForm.amount}
                                onChange={(event) =>
                                  setMarketCorrectionForm({
                                    ...marketCorrectionForm,
                                    amount: event.target.value,
                                  })
                                }
                                required
                              />
                            </Field>

                            <Field label="Corrected purchase date">
                              <input
                                className={inputClass}
                                type="date"
                                min={toDhakaDate(selectedCycle.startsAt)}
                                max={toDhakaDate(selectedCycle.endsAt)}
                                value={marketCorrectionForm.purchaseDate}
                                onChange={(event) =>
                                  setMarketCorrectionForm({
                                    ...marketCorrectionForm,
                                    purchaseDate: event.target.value,
                                  })
                                }
                                required
                              />
                            </Field>

                            <Field label="Description">
                              <input
                                className={inputClass}
                                value={marketCorrectionForm.description}
                                onChange={(event) =>
                                  setMarketCorrectionForm({
                                    ...marketCorrectionForm,
                                    description: event.target.value,
                                  })
                                }
                                maxLength={1000}
                              />
                            </Field>

                            <div className="sm:col-span-2">
                              <Field label="Correction reason (required)">
                                <textarea
                                  className={`${inputClass} min-h-20 resize-y`}
                                  value={marketCorrectionForm.reason}
                                  onChange={(event) =>
                                    setMarketCorrectionForm({
                                      ...marketCorrectionForm,
                                      reason: event.target.value,
                                    })
                                  }
                                  minLength={5}
                                  maxLength={1000}
                                  required
                                />
                              </Field>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={marketCorrectionMutation.isPending}
                            className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                          >
                            {marketCorrectionMutation.isPending
                              ? "Saving correction..."
                              : "Save historical correction"}
                          </button>
                        </form>
                      </section>
                    )}
                </div>
              )}

              {/* SHARED EXPENSES */}
              {activeTab === "expenses" && (
                <div className="space-y-6">
                  {canWrite && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <SectionHeading
                        title="Add shared expense"
                        description="The backend automatically allocates the expense to eligible residents."
                      />

                      <form onSubmit={submitExpense} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Expense category">
                            <select
                              className={inputClass}
                              value={expenseForm.category}
                              onChange={(event) =>
                                setExpenseForm({
                                  ...expenseForm,
                                  category: event.target.value,
                                })
                              }
                            >
                              {EXPENSE_CATEGORIES.map((category) => (
                                <option
                                  key={category.value}
                                  value={category.value}
                                >
                                  {category.label}
                                </option>
                              ))}
                            </select>
                          </Field>

                          <Field label="Expense title">
                            <input
                              className={inputClass}
                              placeholder="e.g. January wood bill"
                              value={expenseForm.title}
                              onChange={(event) =>
                                setExpenseForm({
                                  ...expenseForm,
                                  title: event.target.value,
                                })
                              }
                              maxLength={120}
                              required
                            />
                          </Field>

                          <Field label="Total amount (৳)">
                            <input
                              className={inputClass}
                              type="number"
                              min="0.01"
                              step="0.01"
                              placeholder="0.00"
                              value={expenseForm.totalAmount}
                              onChange={(event) =>
                                setExpenseForm({
                                  ...expenseForm,
                                  totalAmount: event.target.value,
                                })
                              }
                              required
                            />
                          </Field>

                          <Field label="Expense date">
                            <input
                              className={inputClass}
                              type="date"
                              value={expenseForm.expenseDate}
                              min={toDhakaDate(selectedCycle.startsAt)}
                              max={toDhakaDate(selectedCycle.endsAt)}
                              onChange={(event) =>
                                setExpenseForm({
                                  ...expenseForm,
                                  expenseDate: event.target.value,
                                })
                              }
                              required
                            />
                          </Field>

                          <div className="sm:col-span-2">
                            <Field label="Description (optional)">
                              <textarea
                                className={`${inputClass} min-h-20 resize-y`}
                                placeholder="Additional details about this expense"
                                value={expenseForm.description}
                                onChange={(event) =>
                                  setExpenseForm({
                                    ...expenseForm,
                                    description: event.target.value,
                                  })
                                }
                                maxLength={1000}
                              />
                            </Field>
                          </div>
                        </div>

                        <div className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                          This expense will be divided equally among residents
                          eligible for this monthly cycle. The backend saves
                          each resident's allocation and corresponding ledger
                          debit.
                        </div>

                        <button
                          type="submit"
                          disabled={expenseMutation.isPending}
                          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                          <Plus size={17} />
                          {expenseMutation.isPending
                            ? "Allocating..."
                            : "Record shared expense"}
                        </button>
                      </form>
                    </section>
                  )}

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <SectionHeading
                      title="Shared expense history"
                      description="View each expense and its saved resident allocations."
                    />

                    {expenses.length === 0 ? (
                      <EmptyState
                        title="No shared expenses"
                        description="Shared expense records will appear here."
                      />
                    ) : (
                      <div className="space-y-4">
                        {expenses.map((expense) => (
                          <div
                            key={expense.id}
                            className="rounded-xl border border-slate-200 p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-bold text-slate-900">
                                    {expense.title}
                                  </h3>

                                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
                                    {expense.category}
                                  </span>
                                </div>

                                <p className="mt-1 text-xs text-slate-500">
                                  {formatDate(expense.expenseDate)}
                                  {expense.description
                                    ? ` · ${expense.description}`
                                    : ""}
                                </p>

                                <CorrectionBadge
                                  revision={expense.correctionRevision}
                                  reason={expense.correctionReason}
                                  correctedAt={expense.correctedAt}
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                <div className="text-right">
                                  <p className="text-lg font-bold text-slate-900">
                                    {money(expense.totalAmount)}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {expense.allocations?.length || 0} residents
                                  </p>
                                </div>

                                {isReopened && canHistoricalCorrect && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpenseCorrectionTarget(expense.id);
                                      setExpenseCorrectionForm({
                                        category: expense.category || "OTHER",
                                        title: expense.title || "",
                                        description: expense.description || "",
                                        totalAmount: expense.totalAmount || "",
                                        expenseDate: toDhakaDate(
                                          expense.expenseDate,
                                        ),
                                        reason: "",
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100"
                                  >
                                    <Pencil size={13} />
                                    Correct
                                  </button>
                                )}
                              </div>
                            </div>

                            <details className="mt-4 border-t border-slate-100 pt-3">
                              <summary className="cursor-pointer text-xs font-bold text-blue-600">
                                View resident allocations
                              </summary>

                              <div className="mt-3 space-y-2">
                                {(expense.allocations || []).map(
                                  (allocation) => (
                                    <div
                                      key={
                                        allocation.id || allocation.membershipId
                                      }
                                      className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-slate-700">
                                          {allocation.membership?.user?.name ||
                                            allocation.eligibilitySnapshot
                                              ?.residentName ||
                                            "Resident"}
                                        </p>
                                        <p className="text-[11px] text-slate-400">
                                          {allocation.membership?.user?.email ||
                                            ""}
                                        </p>
                                      </div>

                                      <span className="shrink-0 text-sm font-bold text-slate-800">
                                        {money(allocation.amount)}
                                      </span>
                                    </div>
                                  ),
                                )}
                              </div>
                            </details>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {expenseCorrectionTarget &&
                    isReopened &&
                    canHistoricalCorrect && (
                      <section className="rounded-2xl border border-orange-200 bg-orange-50/40 p-5">
                        <SectionHeading
                          title="Historical shared expense correction"
                          description="The original expense is preserved. Previous allocations are reversed and corrected allocations are created."
                          action={
                            <button
                              type="button"
                              onClick={() => setExpenseCorrectionTarget("")}
                              className="rounded-lg p-2 text-slate-500 hover:bg-white"
                              aria-label="Cancel correction"
                            >
                              <X size={18} />
                            </button>
                          }
                        />

                        <form
                          onSubmit={submitExpenseCorrection}
                          className="space-y-4"
                        >
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Category">
                              <select
                                className={inputClass}
                                value={expenseCorrectionForm.category}
                                onChange={(event) =>
                                  setExpenseCorrectionForm({
                                    ...expenseCorrectionForm,
                                    category: event.target.value,
                                  })
                                }
                              >
                                {EXPENSE_CATEGORIES.map((category) => (
                                  <option
                                    key={category.value}
                                    value={category.value}
                                  >
                                    {category.label}
                                  </option>
                                ))}
                              </select>
                            </Field>

                            <Field label="Expense title">
                              <input
                                className={inputClass}
                                value={expenseCorrectionForm.title}
                                onChange={(event) =>
                                  setExpenseCorrectionForm({
                                    ...expenseCorrectionForm,
                                    title: event.target.value,
                                  })
                                }
                                maxLength={120}
                                required
                              />
                            </Field>

                            <Field label="Corrected total amount (৳)">
                              <input
                                className={inputClass}
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={expenseCorrectionForm.totalAmount}
                                onChange={(event) =>
                                  setExpenseCorrectionForm({
                                    ...expenseCorrectionForm,
                                    totalAmount: event.target.value,
                                  })
                                }
                                required
                              />
                            </Field>

                            <Field label="Corrected expense date">
                              <input
                                className={inputClass}
                                type="date"
                                min={toDhakaDate(selectedCycle.startsAt)}
                                max={toDhakaDate(selectedCycle.endsAt)}
                                value={expenseCorrectionForm.expenseDate}
                                onChange={(event) =>
                                  setExpenseCorrectionForm({
                                    ...expenseCorrectionForm,
                                    expenseDate: event.target.value,
                                  })
                                }
                                required
                              />
                            </Field>

                            <div className="sm:col-span-2">
                              <Field label="Description">
                                <textarea
                                  className={`${inputClass} min-h-20 resize-y`}
                                  value={expenseCorrectionForm.description}
                                  onChange={(event) =>
                                    setExpenseCorrectionForm({
                                      ...expenseCorrectionForm,
                                      description: event.target.value,
                                    })
                                  }
                                  maxLength={1000}
                                />
                              </Field>
                            </div>

                            <div className="sm:col-span-2">
                              <Field label="Correction reason (required)">
                                <textarea
                                  className={`${inputClass} min-h-20 resize-y`}
                                  value={expenseCorrectionForm.reason}
                                  onChange={(event) =>
                                    setExpenseCorrectionForm({
                                      ...expenseCorrectionForm,
                                      reason: event.target.value,
                                    })
                                  }
                                  minLength={5}
                                  maxLength={1000}
                                  required
                                />
                              </Field>
                            </div>
                          </div>

                          <div className="rounded-xl bg-orange-100 p-3 text-xs leading-5 text-orange-900">
                            The backend will reverse the previous resident
                            ledger allocations and create new allocations using
                            the corrected total. The original allocation
                            membership list is retained.
                          </div>

                          <button
                            type="submit"
                            disabled={expenseCorrectionMutation.isPending}
                            className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                          >
                            {expenseCorrectionMutation.isPending
                              ? "Saving correction..."
                              : "Save historical correction"}
                          </button>
                        </form>
                      </section>
                    )}
                </div>
              )}

              {/* MONEY LEDGER */}
              {activeTab === "ledger" && (
                <div className="space-y-6">
                  {canWrite && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <SectionHeading
                        title="Record money transaction"
                        description="Record a resident deposit or withdrawal."
                      />

                      <form onSubmit={submitTransaction} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Resident">
                            <select
                              className={inputClass}
                              value={transactionForm.membershipId}
                              onChange={(event) =>
                                setTransactionForm({
                                  ...transactionForm,
                                  membershipId: event.target.value,
                                })
                              }
                              required
                            >
                              <option value="">Select resident</option>

                              {residents.map((resident) => (
                                <option
                                  key={resident.membershipId}
                                  value={resident.membershipId}
                                >
                                  {resident.user?.name || "Resident"}
                                  {resident.user?.email
                                    ? ` — ${resident.user.email}`
                                    : ""}
                                </option>
                              ))}
                            </select>
                          </Field>

                          <Field label="Transaction type">
                            <select
                              className={inputClass}
                              value={transactionForm.type}
                              onChange={(event) =>
                                setTransactionForm({
                                  ...transactionForm,
                                  type: event.target.value,
                                })
                              }
                            >
                              <option value="DEPOSIT">Deposit</option>
                              <option value="WITHDRAWAL">Withdrawal</option>
                            </select>
                          </Field>

                          <Field label="Amount (৳)">
                            <input
                              className={inputClass}
                              type="number"
                              min="0.01"
                              step="0.01"
                              placeholder="0.00"
                              value={transactionForm.amount}
                              onChange={(event) =>
                                setTransactionForm({
                                  ...transactionForm,
                                  amount: event.target.value,
                                })
                              }
                              required
                            />
                          </Field>

                          <Field label="Transaction date">
                            <input
                              className={inputClass}
                              type="date"
                              value={transactionForm.transactionDate}
                              min={toDhakaDate(selectedCycle.startsAt)}
                              max={toDhakaDate(selectedCycle.endsAt)}
                              onChange={(event) =>
                                setTransactionForm({
                                  ...transactionForm,
                                  transactionDate: event.target.value,
                                })
                              }
                              required
                            />
                          </Field>

                          <div className="sm:col-span-2">
                            <Field label="Description (optional)">
                              <textarea
                                className={`${inputClass} min-h-20 resize-y`}
                                placeholder="Payment details or reference"
                                value={transactionForm.description}
                                onChange={(event) =>
                                  setTransactionForm({
                                    ...transactionForm,
                                    description: event.target.value,
                                  })
                                }
                                maxLength={1000}
                              />
                            </Field>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={transactionMutation.isPending}
                          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                          <Plus size={17} />
                          {transactionMutation.isPending
                            ? "Saving..."
                            : "Record transaction"}
                        </button>
                      </form>
                    </section>
                  )}

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <SectionHeading
                      title="Resident account balances"
                      description="Net transactions recorded in this cycle only. Previous balances are carried separately."
                    />

                    {residents.length === 0 ? (
                      <EmptyState
                        title="No resident accounts"
                        description="Resident accounts will appear here."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-120 text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 text-xs text-slate-500">
                              <th className="pb-3 font-semibold">Resident</th>
                              <th className="pb-3 font-semibold">Email</th>
                              <th className="pb-3 text-right font-semibold">
                                Cycle net balance
                              </th>
                            </tr>
                          </thead>

                          <tbody>
                            {residents.map((resident) => (
                              <tr
                                key={resident.membershipId}
                                className="border-b border-slate-50 last:border-0"
                              >
                                <td className="py-3 font-semibold text-slate-800">
                                  {resident.user?.name || "Resident"}
                                </td>

                                <td className="py-3 text-slate-500">
                                  {resident.user?.email || "—"}
                                </td>

                                <td
                                  className={`py-3 text-right font-bold ${
                                    Number(resident.cycleNetBalance) >= 0
                                      ? "text-emerald-600"
                                      : "text-red-600"
                                  }`}
                                >
                                  {money(resident.cycleNetBalance)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <SectionHeading
                      title="Transaction history"
                      description={`${transactions.length} transactions in this monthly cycle`}
                    />

                    {transactions.length === 0 ? (
                      <EmptyState
                        title="No transactions"
                        description="Deposits, withdrawals and expense allocations will appear here."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[750px] text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 text-xs text-slate-500">
                              <th className="pb-3 font-semibold">Resident</th>
                              <th className="pb-3 font-semibold">Type</th>
                              <th className="pb-3 font-semibold">Date</th>
                              <th className="pb-3 font-semibold">
                                Description
                              </th>
                              <th className="pb-3 text-right font-semibold">
                                Amount
                              </th>
                              <th className="pb-3 text-right font-semibold">
                                Actions
                              </th>
                            </tr>
                          </thead>

                          <tbody>
                            {transactions.map((transaction) => {
                              const canAdjust =
                                canWrite &&
                                ["DEPOSIT", "WITHDRAWAL", "REFUND"].includes(
                                  transaction.type,
                                ) &&
                                !transaction.originalTransactionId;

                              return (
                                <tr
                                  key={transaction.id}
                                  className="border-b border-slate-50 last:border-0"
                                >
                                  <td className="py-3 font-semibold text-slate-800">
                                    {transaction.resident?.name || "Resident"}
                                  </td>

                                  <td className="py-3">
                                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                                      {transaction.type}
                                    </span>
                                  </td>

                                  <td className="py-3 text-slate-500">
                                    {formatDate(transaction.transactionDate)}
                                  </td>

                                  <td className="max-w-52 py-3 text-slate-500">
                                    <p className="truncate">
                                      {transaction.description || "—"}
                                    </p>

                                    {transaction.correctionReason && (
                                      <p className="mt-1 text-xs text-amber-700">
                                        Reason: {transaction.correctionReason}
                                      </p>
                                    )}
                                  </td>

                                  <td
                                    className={`py-3 text-right font-bold ${
                                      Number(transaction.signedAmount) >= 0
                                        ? "text-emerald-600"
                                        : "text-red-600"
                                    }`}
                                  >
                                    {Number(transaction.signedAmount) > 0
                                      ? "+"
                                      : ""}
                                    {money(transaction.signedAmount)}
                                  </td>

                                  <td className="py-3 text-right">
                                    {canAdjust && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdjustmentTarget(transaction.id);
                                          setAdjustmentForm({
                                            signedAmount: "",
                                            transactionDate: toDhakaDate(
                                              transaction.transactionDate,
                                            ),
                                            reason: "",
                                          });
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                                      >
                                        <Pencil size={13} />
                                        Adjust
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {adjustmentTarget && canWrite && (
                    <section className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5">
                      <SectionHeading
                        title="Adjust money transaction"
                        description="This creates a new adjustment entry. The original transaction will not be changed."
                        action={
                          <button
                            type="button"
                            onClick={() => setAdjustmentTarget("")}
                            className="rounded-lg p-2 text-slate-500 hover:bg-white"
                            aria-label="Cancel adjustment"
                          >
                            <X size={18} />
                          </button>
                        }
                      />

                      <form onSubmit={submitAdjustment} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Signed adjustment amount (৳)">
                            <input
                              className={inputClass}
                              type="number"
                              step="0.01"
                              placeholder="Example: 100 or -50"
                              value={adjustmentForm.signedAmount}
                              onChange={(event) =>
                                setAdjustmentForm({
                                  ...adjustmentForm,
                                  signedAmount: event.target.value,
                                })
                              }
                              required
                            />
                          </Field>

                          <Field label="Adjustment date">
                            <input
                              className={inputClass}
                              type="date"
                              min={toDhakaDate(selectedCycle.startsAt)}
                              max={toDhakaDate(selectedCycle.endsAt)}
                              value={adjustmentForm.transactionDate}
                              onChange={(event) =>
                                setAdjustmentForm({
                                  ...adjustmentForm,
                                  transactionDate: event.target.value,
                                })
                              }
                              required
                            />
                          </Field>

                          <div className="sm:col-span-2">
                            <Field label="Reason (required)">
                              <textarea
                                className={`${inputClass} min-h-20 resize-y`}
                                placeholder="Explain why this transaction needs adjustment"
                                value={adjustmentForm.reason}
                                onChange={(event) =>
                                  setAdjustmentForm({
                                    ...adjustmentForm,
                                    reason: event.target.value,
                                  })
                                }
                                minLength={5}
                                maxLength={1000}
                                required
                              />
                            </Field>
                          </div>
                        </div>

                        <p className="text-xs text-slate-500">
                          Positive amount adds money to the resident account.
                          Negative amount deducts money from the resident
                          account.
                        </p>

                        <button
                          type="submit"
                          disabled={adjustmentMutation.isPending}
                          className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {adjustmentMutation.isPending
                            ? "Saving adjustment..."
                            : "Save money adjustment"}
                        </button>
                      </form>
                    </section>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
