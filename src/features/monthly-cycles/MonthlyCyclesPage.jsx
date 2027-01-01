import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarDays,
  Clock3,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useWorkspace } from "../../contexts/useWorkspace";
import { api } from "../../lib/api";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function getDhakaYearMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  return {
    year: Number(parts.find((part) => part.type === "year").value),
    month: Number(parts.find((part) => part.type === "month").value),
  };
}

function getError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function cycleLabel(cycle) {
  return `${MONTHS[cycle.month - 1]} ${cycle.year}`;
}

function StatusBadge({ status }) {
  const styles = {
    DRAFT: "bg-slate-100 text-slate-700",
    OPEN: "bg-emerald-100 text-emerald-700",
    READY_FOR_REVIEW: "bg-amber-100 text-amber-800",
    CLOSED: "bg-blue-100 text-blue-700",
    REOPENED: "bg-orange-100 text-orange-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status?.replaceAll("_", " ") || "UNKNOWN"}
    </span>
  );
}

function SummaryCard({ label, value, icon: Icon, color }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className={`rounded-xl p-2 ${color}`}>
          <Icon size={18} />
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function MonthlyCyclesPage() {
  const queryClient = useQueryClient();
  const { selectedWorkspaceId, selectedWorkspace } = useWorkspace();

  const roles = selectedWorkspace?.roles || [];
  const isMainAdmin = roles.includes("MAIN_ADMIN");

  const today = useMemo(() => getDhakaYearMonth(), []);

  const [year, setYear] = useState(String(today.year));
  const [month, setMonth] = useState(String(today.month));
  const [reopeningCycle, setReopeningCycle] = useState(null);
  const [reopenReason, setReopenReason] = useState("");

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

  const cycles = cyclesQuery.data || [];

  const refreshCycles = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["monthly-cycles", selectedWorkspaceId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["daily-meal-plans", selectedWorkspaceId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["monthly-cycle"],
      }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/monthly-cycles`,
        {
          year: Number(year),
          month: Number(month),
        },
      );
      return response.data;
    },
    onSuccess: async () => {
      toast.success("Monthly cycle created successfully.");
      await refreshCycles();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const actionMutation = useMutation({
    mutationFn: async ({ cycle, action, reason }) => {
      const url = `/workspaces/${selectedWorkspaceId}/monthly-cycles/${cycle.id}`;

      const response = await api.post(
        `${url}/${action}`,
        action === "reopen" ? { reason } : {},
      );

      return { response, action };
    },
    onSuccess: async ({ action }) => {
      const messages = {
        open: "Monthly cycle opened.",
        "ready-for-review": "Cycle marked ready for review.",
        close: "Monthly cycle closed successfully.",
        reopen: "Monthly cycle reopened.",
      };

      toast.success(messages[action] || "Cycle updated.");
      setReopeningCycle(null);
      setReopenReason("");
      await refreshCycles();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const counts = useMemo(
    () => ({
      total: cycles.length,
      open: cycles.filter((cycle) => cycle.status === "OPEN").length,
      review: cycles.filter((cycle) => cycle.status === "READY_FOR_REVIEW")
        .length,
      closed: cycles.filter((cycle) => cycle.status === "CLOSED").length,
    }),
    [cycles],
  );

  function handleCreate(event) {
    event.preventDefault();

    const exists = cycles.some(
      (cycle) => cycle.year === Number(year) && cycle.month === Number(month),
    );

    if (exists) {
      toast.error("A monthly cycle already exists for this month.");
      return;
    }

    if (
      !window.confirm(
        `Create the ${MONTHS[Number(month) - 1]} ${year} monthly cycle?`,
      )
    ) {
      return;
    }

    createMutation.mutate();
  }

  function handleAction(cycle, action) {
    const messages = {
      open: `Open ${cycleLabel(cycle)}?`,
      "ready-for-review": `Mark ${cycleLabel(cycle)} as ready for review?`,
      close: `Close ${cycleLabel(cycle)}? The backend will validate the financial records before closing.`,
    };

    if (!window.confirm(messages[action])) return;

    actionMutation.mutate({ cycle, action });
  }

  function submitReopen(event) {
    event.preventDefault();

    if (reopenReason.trim().length < 5) {
      toast.error("Please enter a reason of at least 5 characters.");
      return;
    }

    actionMutation.mutate({
      cycle: reopeningCycle,
      action: "reopen",
      reason: reopenReason.trim(),
    });
  }

  if (!selectedWorkspaceId) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <CalendarDays className="mx-auto text-slate-400" size={32} />
        <h2 className="mt-3 font-bold text-slate-900">Select a workspace</h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose a workspace to manage its monthly cycles.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-cyan-700">
            <CalendarDays size={16} />
            MONTHLY ACCOUNTING PERIODS
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Monthly cycles
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, review, close and reopen monthly accounting cycles.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cyclesQuery.refetch()}
          disabled={cyclesQuery.isFetching}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={cyclesQuery.isFetching ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total cycles"
          value={counts.total}
          icon={CalendarDays}
          color="bg-cyan-50 text-cyan-700"
        />
        <SummaryCard
          label="Open cycles"
          value={counts.open}
          icon={Clock3}
          color="bg-emerald-50 text-emerald-700"
        />
        <SummaryCard
          label="Ready for review"
          value={counts.review}
          icon={ShieldCheck}
          color="bg-amber-50 text-amber-700"
        />
        <SummaryCard
          label="Closed cycles"
          value={counts.closed}
          icon={Lock}
          color="bg-blue-50 text-blue-700"
        />
      </div>

      {isMainAdmin && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="font-bold text-slate-900">Create monthly cycle</h2>
            <p className="mt-1 text-sm text-slate-500">
              A new cycle starts in DRAFT status. You can open it after
              creation.
            </p>
          </div>

          <form
            onSubmit={handleCreate}
            className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          >
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Year
              </span>
              <input
                type="number"
                min="2020"
                max="2100"
                required
                value={year}
                onChange={(event) => setYear(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Month
              </span>
              <select
                required
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              >
                {MONTHS.map((name, index) => (
                  <option key={name} value={index + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              <Plus size={17} />
              {createMutation.isPending ? "Creating..." : "Create cycle"}
            </button>
          </form>
        </section>
      )}

      {cyclesQuery.isLoading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading monthly cycles...
        </div>
      )}

      {cyclesQuery.isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <AlertCircle className="mb-2" size={20} />
          {getError(cyclesQuery.error)}
        </div>
      )}

      {!cyclesQuery.isLoading &&
        !cyclesQuery.isError &&
        cycles.length === 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
            <CalendarDays className="mx-auto text-amber-600" size={32} />
            <h3 className="mt-3 font-bold text-amber-900">
              No monthly cycles yet
            </h3>
            <p className="mt-1 text-sm text-amber-800">
              {isMainAdmin
                ? "Create your first monthly cycle above."
                : "Ask your Main Admin to create a monthly cycle."}
            </p>
          </div>
        )}

      {cycles.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-bold text-slate-900">Cycle history</h2>
            <p className="mt-1 text-xs text-slate-500">
              All monthly cycles in this workspace.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-bold">Monthly cycle</th>
                  <th className="px-5 py-3 font-bold">Period</th>
                  <th className="px-5 py-3 font-bold">Status</th>
                  <th className="px-5 py-3 font-bold">Created</th>
                  <th className="px-5 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cycles.map((cycle) => {
                  const busy =
                    actionMutation.isPending &&
                    actionMutation.variables?.cycle?.id === cycle.id;

                  return (
                    <tr key={cycle.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="text-sm font-bold text-slate-900">
                          {cycleLabel(cycle)}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {cycle._count?.events ?? 0} recorded events
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {formatDate(cycle.startsAt)} –{" "}
                        {formatDate(cycle.endsAt)}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={cycle.status} />
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-500">
                        {formatDate(cycle.createdAt)}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {!isMainAdmin && (
                            <span className="text-xs text-slate-400">
                              Read only
                            </span>
                          )}

                          {isMainAdmin && cycle.status === "DRAFT" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleAction(cycle, "open")}
                              className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              {busy ? "Working..." : "Open cycle"}
                            </button>
                          )}

                          {isMainAdmin && cycle.status === "OPEN" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleAction(cycle, "ready-for-review")
                              }
                              className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                            >
                              Mark ready
                            </button>
                          )}

                          {isMainAdmin &&
                            cycle.status === "READY_FOR_REVIEW" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleAction(cycle, "close")}
                                className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                              >
                                Close cycle
                              </button>
                            )}

                          {isMainAdmin && cycle.status === "CLOSED" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setReopeningCycle(cycle);
                                setReopenReason("");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100 disabled:opacity-50"
                            >
                              <RotateCcw size={13} />
                              Reopen
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {reopeningCycle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitReopen}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <RotateCcw size={21} />
            </div>

            <h2 className="text-lg font-bold text-slate-900">
              Reopen {cycleLabel(reopeningCycle)}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Reopening allows authorized historical corrections. Provide a
              reason for this action.
            </p>

            <label className="mt-5 block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Reopen reason
              </span>
              <textarea
                required
                minLength={5}
                maxLength={1000}
                rows={4}
                value={reopenReason}
                onChange={(event) => setReopenReason(event.target.value)}
                placeholder="Explain why this cycle needs to be reopened..."
                className="w-full resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => {
                  setReopeningCycle(null);
                  setReopenReason("");
                }}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  actionMutation.isPending || reopenReason.trim().length < 5
                }
                className="rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {actionMutation.isPending ? "Reopening..." : "Confirm reopen"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
