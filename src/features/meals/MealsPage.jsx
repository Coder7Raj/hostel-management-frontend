import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  RefreshCw,
  Save,
  Utensils,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useWorkspace } from "../../contexts/useWorkspace";
import { api } from "../../lib/api";

const CATEGORIES = [
  {
    value: "FULL_PLAN_1",
    label: "Full Plan 1",
    meals: "Breakfast · Lunch · Dinner",
    fde: "1.00",
  },
  {
    value: "FULL_PLAN_2",
    label: "Full Plan 2",
    meals: "Lunch · Dinner",
    fde: "1.00",
  },
  { value: "HALF_PLAN_1", label: "Half Plan 1", meals: "Lunch", fde: "0.50" },
  { value: "HALF_PLAN_2", label: "Half Plan 2", meals: "Dinner", fde: "0.50" },
  { value: "OFF", label: "Off", meals: "No meals", fde: "0.00" },
];

function getDhakaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function toDhakaDate(value) {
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
  return new Date(`${value}T12:00:00+06:00`).toLocaleDateString("en-BD", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function StatusBadge({ status }) {
  const styles = {
    DRAFT: "bg-slate-100 text-slate-700",
    REVIEW: "bg-amber-100 text-amber-800",
    PUBLISHED: "bg-emerald-100 text-emerald-700",
    LOCKED: "bg-blue-100 text-blue-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status || "NOT SAVED"}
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

export default function MealsPage() {
  const queryClient = useQueryClient();
  const { selectedWorkspaceId, selectedWorkspace } = useWorkspace();

  const roles = selectedWorkspace?.roles || [];
  const isMealManager = roles.includes("MEAL_MANAGER");
  const isMainAdmin = roles.includes("MAIN_ADMIN");
  const canManage = isMealManager;
  const canLock = isMainAdmin;

  const [requestedCycleId, setRequestedCycleId] = useState("");
  const [selectedDate, setSelectedDate] = useState(getDhakaToday());
  const [categoryEdits, setCategoryEdits] = useState({});
  const [correctionReason, setCorrectionReason] = useState("");
  const [historicalReason, setHistoricalReason] = useState("");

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

  // Keep the user's requested selection when valid, and otherwise choose the
  // same OPEN/first-cycle default without synchronizing state in an effect.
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

  const dateInsideCycle =
    selectedCycle &&
    selectedDate >= toDhakaDate(selectedCycle.startsAt) &&
    selectedDate <= toDhakaDate(selectedCycle.endsAt);

  const mealQuery = useQuery({
    queryKey: [
      "daily-meal-plans",
      selectedWorkspaceId,
      selectedCycleId,
      selectedDate,
    ],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/meal-plans/${selectedCycleId}/${selectedDate}`,
      );
      return response.data.data;
    },
    enabled: Boolean(selectedWorkspaceId && selectedCycleId && dateInsideCycle),
  });

  const mealData = mealQuery.data;
  const residents = useMemo(() => mealData?.plans ?? [], [mealData?.plans]);

  const selectionKey = `${selectedWorkspaceId}:${selectedCycleId}:${selectedDate}`;
  const activeCategoryEdits = useMemo(
    () => (categoryEdits.key === selectionKey ? categoryEdits.values : {}),
    [categoryEdits, selectionKey],
  );
  const categories = useMemo(() => {
    const next = {};
    for (const resident of residents) {
      next[resident.membershipId] =
        activeCategoryEdits[resident.membershipId] ??
        resident.mealPlan?.category ??
        "";
    }
    return next;
  }, [residents, activeCategoryEdits]);

  const allAssigned =
    residents.length > 0 &&
    residents.every((resident) => Boolean(categories[resident.membershipId]));

  const planStatuses = residents
    .map((resident) => resident.mealPlan?.status)
    .filter(Boolean);

  const uniqueStatuses = [...new Set(planStatuses)];
  const currentStatus =
    uniqueStatuses.length === 1 && planStatuses.length === residents.length
      ? uniqueStatuses[0]
      : planStatuses.length === 0
        ? "DRAFT"
        : "MIXED";

  const cutoffTime = new Date(
    new Date(`${selectedDate}T00:00:00+06:00`).getTime() - 2 * 60 * 60 * 1000,
  );
  const isLate = new Date() >= cutoffTime;

  const invalidateMealData = async () => {
    await queryClient.invalidateQueries({
      queryKey: [
        "daily-meal-plans",
        selectedWorkspaceId,
        selectedCycleId,
        selectedDate,
      ],
    });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const plans = residents.map((resident) => ({
        membershipId: resident.membershipId,
        category: categories[resident.membershipId],
      }));

      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/meal-plans/${selectedCycleId}/${selectedDate}`,
        {
          plans,
          ...(correctionReason.trim()
            ? { correctionReason: correctionReason.trim() }
            : {}),
        },
      );
      return response.data;
    },
    onSuccess: async (response) => {
      toast.success(response.message || "Meal plans saved.");
      setCategoryEdits({ key: selectionKey, values: {} });
      await invalidateMealData();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const reviewMutation = useMutation({
    mutationFn: async () =>
      api.post(
        `/workspaces/${selectedWorkspaceId}/meal-plans/${selectedCycleId}/${selectedDate}/review`,
      ),
    onSuccess: async () => {
      toast.success("Daily plans submitted for review.");
      await invalidateMealData();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const publishMutation = useMutation({
    mutationFn: async () =>
      api.post(
        `/workspaces/${selectedWorkspaceId}/meal-plans/${selectedCycleId}/${selectedDate}/publish`,
      ),
    onSuccess: async () => {
      toast.success("Daily meal plans published.");
      await invalidateMealData();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const lockMutation = useMutation({
    mutationFn: async () =>
      api.post(
        `/workspaces/${selectedWorkspaceId}/meal-plans/${selectedCycleId}/${selectedDate}/lock`,
      ),
    onSuccess: async () => {
      toast.success("Daily meal plans locked.");
      await invalidateMealData();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const historicalMutation = useMutation({
    mutationFn: async () => {
      const plans = residents.map((resident) => ({
        membershipId: resident.membershipId,
        category: categories[resident.membershipId],
      }));

      const response = await api.patch(
        `/workspaces/${selectedWorkspaceId}/meal-plans/${selectedCycleId}/${selectedDate}/historical-corrections`,
        {
          plans,
          correctionReason: historicalReason.trim(),
        },
      );
      return response.data;
    },
    onSuccess: async () => {
      toast.success("Historical meal plans corrected.");
      setCategoryEdits({ key: selectionKey, values: {} });
      await invalidateMealData();
    },
    onError: (error) => toast.error(getError(error)),
  });

  const busy =
    saveMutation.isPending ||
    reviewMutation.isPending ||
    publishMutation.isPending ||
    lockMutation.isPending ||
    historicalMutation.isPending;

  const savedCount = residents.filter((resident) =>
    Boolean(resident.mealPlan),
  ).length;

  const fullCount = residents.filter(
    (resident) =>
      resident.mealPlan?.fde === "1" || resident.mealPlan?.fde === "1.00",
  ).length;

  const halfCount = residents.filter(
    (resident) =>
      resident.mealPlan?.fde === "0.5" || resident.mealPlan?.fde === "0.50",
  ).length;

  const offCount = residents.filter(
    (resident) =>
      resident.mealPlan?.fde === "0" || resident.mealPlan?.fde === "0.00",
  ).length;

  const isOpenCycle = selectedCycle?.status === "OPEN";
  const isReopenedCycle = selectedCycle?.status === "REOPENED";
  const isLocked = currentStatus === "LOCKED";
  const isPublished = currentStatus === "PUBLISHED";
  const isReview = currentStatus === "REVIEW";

  const canSaveNormally =
    canManage &&
    isOpenCycle &&
    !isLate &&
    !isLocked &&
    !isReview &&
    !isPublished;

  const canSaveLate =
    canManage && isOpenCycle && isLate && isPublished && residents.length > 0;

  const canCorrectHistorical =
    canManage &&
    isReopenedCycle &&
    residents.length > 0 &&
    residents.every((resident) =>
      ["PUBLISHED", "LOCKED"].includes(resident.mealPlan?.status),
    );

  const canReview =
    canManage &&
    isOpenCycle &&
    !isLate &&
    allAssigned &&
    savedCount === residents.length &&
    residents.every(
      (resident) => !resident.mealPlan || resident.mealPlan.status === "DRAFT",
    );

  const canPublish =
    canManage &&
    isOpenCycle &&
    !isLate &&
    allAssigned &&
    residents.every((resident) => resident.mealPlan?.status === "REVIEW");

  const canLockNow = canLock && isPublished && selectedDate < getDhakaToday();

  function updateCategory(membershipId, category) {
    setCategoryEdits((current) => ({
      key: selectionKey,
      values: {
        ...(current.key === selectionKey ? current.values : {}),
        [membershipId]: category,
      },
    }));
  }

  function changeCycle(cycleId) {
    setRequestedCycleId(cycleId);
    setCategoryEdits({ key: "", values: {} });
    setCorrectionReason("");
    setHistoricalReason("");
  }

  function changeDate(date) {
    setSelectedDate(date);
    setCategoryEdits({ key: "", values: {} });
    setCorrectionReason("");
    setHistoricalReason("");
  }

  if (!selectedWorkspaceId) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <Utensils className="mx-auto text-slate-400" size={32} />
        <h2 className="mt-3 font-bold text-slate-900">Select a workspace</h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose a workspace to view its daily meal plans.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-cyan-700">
            <Utensils size={16} />
            DAILY MEAL OPERATIONS
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Meal management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage, review and publish residents' daily meal plans.
          </p>
        </div>

        <button
          type="button"
          onClick={() => mealQuery.refetch()}
          disabled={mealQuery.isFetching || !dateInsideCycle}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={mealQuery.isFetching ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Eligible residents"
          value={mealData?.totalEligibleResidents ?? "—"}
          icon={Utensils}
          color="bg-cyan-50 text-cyan-700"
        />
        <SummaryCard
          label="Plans assigned"
          value={savedCount}
          icon={ClipboardCheck}
          color="bg-blue-50 text-blue-700"
        />
        <SummaryCard
          label="Full meal plans"
          value={fullCount}
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-700"
        />
        <SummaryCard
          label="Half / Off"
          value={`${halfCount} / ${offCount}`}
          icon={CalendarDays}
          color="bg-amber-50 text-amber-700"
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">
              Monthly cycle
            </span>
            <select
              value={selectedCycleId}
              onChange={(event) => changeCycle(event.target.value)}
              disabled={cyclesQuery.isLoading || cycles.length === 0}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            >
              <option value="">Select monthly cycle</option>
              {cycles.map((cycle) => (
                <option key={cycle.id} value={cycle.id}>
                  {new Date(
                    `${cycle.year}-${String(cycle.month).padStart(2, "0")}-15T12:00:00`,
                  ).toLocaleDateString("en-BD", {
                    month: "long",
                    year: "numeric",
                  })}{" "}
                  — {cycle.status}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">
              Meal date
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => changeDate(event.target.value)}
              min={
                selectedCycle ? toDhakaDate(selectedCycle.startsAt) : undefined
              }
              max={
                selectedCycle ? toDhakaDate(selectedCycle.endsAt) : undefined
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </label>

          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">Plan status</p>
            <div className="mt-1">
              <StatusBadge status={currentStatus} />
            </div>
          </div>
        </div>

        {selectedCycle && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>
              Cycle: {formatDate(toDhakaDate(selectedCycle.startsAt))} –{" "}
              {formatDate(toDhakaDate(selectedCycle.endsAt))}
            </span>
            <span>
              Cycle status:{" "}
              <strong className="text-slate-700">{selectedCycle.status}</strong>
            </span>
            <span>Cutoff: 10:00 PM on the previous day (Bangladesh time)</span>
          </div>
        )}
      </section>

      {cyclesQuery.isLoading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading monthly cycles...
        </div>
      )}

      {cyclesQuery.isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <AlertCircle className="mb-2" size={20} />
          {getError(cyclesQuery.error)}
          <button
            type="button"
            onClick={() => cyclesQuery.refetch()}
            className="ml-2 font-bold underline"
          >
            Retry
          </button>
        </div>
      )}

      {!cyclesQuery.isLoading &&
        !cyclesQuery.isError &&
        cycles.length === 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
            No monthly cycle exists yet. Ask the Main Admin to create and open a
            monthly cycle.
          </div>
        )}

      {selectedCycle && !dateInsideCycle && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          Select a date inside the selected monthly cycle.
        </div>
      )}

      {dateInsideCycle && (
        <>
          {mealQuery.isLoading && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading daily meal plans...
            </div>
          )}

          {mealQuery.isError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              <AlertCircle className="mb-2" size={20} />
              {getError(mealQuery.error)}
              <button
                type="button"
                onClick={() => mealQuery.refetch()}
                className="ml-2 font-bold underline"
              >
                Retry
              </button>
            </div>
          )}

          {mealData && (
            <>
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div>
                    <h2 className="font-bold text-slate-900">
                      Resident meal plans
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(selectedDate)} · {residents.length} eligible
                      residents
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canManage && (
                      <span className="rounded-full bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-cyan-700">
                        Meal Manager access
                      </span>
                    )}
                    {!canManage && (
                      <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                        Read-only view
                      </span>
                    )}
                  </div>
                </div>

                {residents.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No eligible residents found for this date.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-190 text-left">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-5 py-3 font-bold">Resident</th>
                          <th className="px-5 py-3 font-bold">Meal category</th>
                          <th className="px-5 py-3 font-bold">
                            Meals included
                          </th>
                          <th className="px-5 py-3 font-bold">FDE</th>
                          <th className="px-5 py-3 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {residents.map((resident) => {
                          const category = CATEGORIES.find(
                            (item) =>
                              item.value ===
                              (categories[resident.membershipId] ||
                                resident.mealPlan?.category),
                          );

                          return (
                            <tr
                              key={resident.membershipId}
                              className="transition hover:bg-slate-50/70"
                            >
                              <td className="px-5 py-4">
                                <p className="text-sm font-semibold text-slate-900">
                                  {resident.resident?.name || "Resident"}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {resident.resident?.email || ""}
                                </p>
                              </td>
                              <td className="px-5 py-4">
                                <select
                                  value={
                                    categories[resident.membershipId] || ""
                                  }
                                  disabled={
                                    !canManage ||
                                    (isLocked && !isReopenedCycle) ||
                                    isReview ||
                                    (isPublished && !canSaveLate) ||
                                    (!isOpenCycle && !isReopenedCycle)
                                  }
                                  onChange={(event) =>
                                    updateCategory(
                                      resident.membershipId,
                                      event.target.value,
                                    )
                                  }
                                  className="w-full max-w-48 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                                >
                                  <option value="">Select plan</option>
                                  {CATEGORIES.map((item) => (
                                    <option key={item.value} value={item.value}>
                                      {item.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-5 py-4 text-xs text-slate-600">
                                {category?.meals || "—"}
                              </td>
                              <td className="px-5 py-4 text-sm font-semibold tabular-nums text-slate-700">
                                {category?.fde || resident.mealPlan?.fde || "—"}
                              </td>
                              <td className="px-5 py-4">
                                <StatusBadge
                                  status={
                                    resident.mealPlan?.status || "NOT SAVED"
                                  }
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <p className="text-xs text-slate-500">
                    {savedCount} of {residents.length} plans saved.
                    {!allAssigned && residents.length > 0
                      ? " Assign every eligible resident before review."
                      : ""}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {canSaveNormally && (
                      <button
                        type="button"
                        disabled={busy || !allAssigned}
                        onClick={() => saveMutation.mutate()}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Save size={16} />
                        {saveMutation.isPending ? "Saving..." : "Save plans"}
                      </button>
                    )}

                    {canSaveLate && (
                      <button
                        type="button"
                        disabled={
                          busy ||
                          !correctionReason.trim() ||
                          correctionReason.trim().length < 5 ||
                          !allAssigned
                        }
                        onClick={() => saveMutation.mutate()}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        <Save size={16} />
                        Save late correction
                      </button>
                    )}

                    {canReview && (
                      <button
                        type="button"
                        disabled={busy || !allAssigned}
                        onClick={() => {
                          if (
                            window.confirm(
                              "Submit all daily meal plans for review?",
                            )
                          ) {
                            reviewMutation.mutate();
                          }
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <ClipboardCheck size={16} />
                        Submit for review
                      </button>
                    )}

                    {canPublish && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              "Publish these meal plans for all residents?",
                            )
                          ) {
                            publishMutation.mutate();
                          }
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 size={16} />
                        Publish plans
                      </button>
                    )}

                    {canLockNow && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              "Lock this published day's meal plans? This cannot be undone here.",
                            )
                          ) {
                            lockMutation.mutate();
                          }
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-900 disabled:opacity-50"
                      >
                        <Lock size={16} />
                        Lock plans
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {canManage && isLate && isOpenCycle && isPublished && (
                <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <h3 className="font-bold text-amber-900">
                    Late correction required
                  </h3>
                  <p className="mt-1 text-sm text-amber-800">
                    The 10:00 PM previous-day cutoff has passed. Only existing
                    published plans can be corrected, and a reason is required.
                  </p>
                  <textarea
                    value={correctionReason}
                    onChange={(event) =>
                      setCorrectionReason(event.target.value)
                    }
                    maxLength={1000}
                    rows={2}
                    placeholder="Explain why this late correction is necessary (at least 5 characters)."
                    className="mt-3 w-full rounded-xl border border-amber-200 bg-white p-3 text-sm outline-none focus:border-amber-500"
                  />
                </section>
              )}

              {canManage && isReopenedCycle && (
                <section className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
                  <h3 className="font-bold text-violet-900">
                    Historical correction
                  </h3>
                  <p className="mt-1 text-sm text-violet-800">
                    This cycle is reopened. Corrections require a reason and are
                    recorded in the audit log.
                  </p>
                  <textarea
                    value={historicalReason}
                    onChange={(event) =>
                      setHistoricalReason(event.target.value)
                    }
                    maxLength={1000}
                    rows={2}
                    placeholder="Enter the historical correction reason (at least 5 characters)."
                    className="mt-3 w-full rounded-xl border border-violet-200 bg-white p-3 text-sm outline-none focus:border-violet-500"
                  />
                  <button
                    type="button"
                    disabled={
                      busy ||
                      !canCorrectHistorical ||
                      historicalReason.trim().length < 5 ||
                      !allAssigned
                    }
                    onClick={() => {
                      if (
                        window.confirm("Save these historical corrections?")
                      ) {
                        historicalMutation.mutate();
                      }
                    }}
                    className="mt-3 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50"
                  >
                    <Save size={16} />
                    Apply historical correction
                  </button>
                </section>
              )}

              {!canManage && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  You can view daily meal plans. Only the assigned Meal Manager
                  can edit, review or publish them.
                </div>
              )}

              {canManage && !isOpenCycle && !isReopenedCycle && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  This cycle is {selectedCycle.status}. Operational meal-plan
                  editing is available only while the cycle is OPEN.
                </div>
              )}

              {isLocked && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
                  <Lock className="mr-2 inline" size={15} />
                  These meal plans are locked and cannot be changed through
                  normal editing.
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
