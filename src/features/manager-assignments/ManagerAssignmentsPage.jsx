import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  History,
  Pencil,
  ShieldCheck,
  UserRound,
  Users,
  Utensils,
  Wheat,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useWorkspace } from "../../contexts/useWorkspace";
import { api } from "../../lib/api";

const MANAGER_TYPES = {
  MEAL_MANAGER: {
    label: "Meal Manager",
    description: "Responsible for meal plans and meal records.",
    icon: Utensils,
    color: "blue",
  },
  RICE_MANAGER: {
    label: "Rice Manager",
    description: "Responsible for rice deposits and rice records.",
    icon: Wheat,
    color: "amber",
  },
};

function getError(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function getToday() {
  const now = new Date();

  // Use the workspace's Dhaka timezone for the default date.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

function getResidentName(assignment) {
  return assignment?.membership?.user?.name || "Unknown resident";
}

function getResidentEmail(assignment) {
  return assignment?.membership?.user?.email || "";
}

function AssignmentStatus({ assignment }) {
  if (assignment.isCancelled) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
        <XCircle size={13} />
        Cancelled
      </span>
    );
  }
  if (assignment.isCurrent) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
        <CheckCircle2 size={13} />
        Current
      </span>
    );
  }

  if (assignment.isScheduled) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
        <Clock3 size={13} />
        Scheduled
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
      <History size={13} />
      Historical
    </span>
  );
}

function ManagerCard({ type, assignments }) {
  const config = MANAGER_TYPES[type];
  const Icon = config.icon;

  const current = assignments.find(
    (assignment) => assignment.managerType === type && assignment.isCurrent,
  );

  const scheduled = assignments
    .filter(
      (assignment) => assignment.managerType === type && assignment.isScheduled,
    )
    .sort(
      (a, b) =>
        new Date(a.effectiveFrom).getTime() -
        new Date(b.effectiveFrom).getTime(),
    );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${
              type === "MEAL_MANAGER"
                ? "bg-blue-50 text-blue-600"
                : "bg-amber-50 text-amber-600"
            }`}
          >
            <Icon size={21} />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">{config.label}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {config.description}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {current ? "Assigned" : "Unassigned"}
        </span>
      </div>

      <div className="mt-5 rounded-xl bg-slate-50 p-4">
        {current ? (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Current manager
            </p>
            <p className="mt-2 font-semibold text-slate-900">
              {getResidentName(current)}
            </p>
            {getResidentEmail(current) && (
              <p className="mt-1 text-xs text-slate-500">
                {getResidentEmail(current)}
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Effective from: {formatDate(current.effectiveFrom)}
            </p>
          </>
        ) : (
          <div className="py-2 text-center">
            <UserRound className="mx-auto mb-2 text-slate-300" size={25} />
            <p className="text-sm font-medium text-slate-600">
              No current manager assigned
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Assign an active resident below.
            </p>
          </div>
        )}
      </div>

      {scheduled.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Next scheduled assignment
          </p>
          <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3">
            <p className="text-sm font-semibold text-slate-800">
              {getResidentName(scheduled[0])}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Starts {formatDate(scheduled[0].effectiveFrom)}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

export default function ManagerAssignmentsPage() {
  const queryClient = useQueryClient();
  const { selectedWorkspace, selectedWorkspaceId } = useWorkspace();

  const roles = selectedWorkspace?.roles || [];
  const isMainAdmin = roles.includes("MAIN_ADMIN");

  const [membershipId, setMembershipId] = useState("");
  const [managerType, setManagerType] = useState("MEAL_MANAGER");
  const [effectiveFrom, setEffectiveFrom] = useState(getToday());

  const [editingAssignment, setEditingAssignment] = useState(null);
  const [editMembershipId, setEditMembershipId] = useState("");
  const [editEffectiveFrom, setEditEffectiveFrom] = useState("");

  const membersQuery = useQuery({
    queryKey: ["workspace-members", selectedWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/members`,
      );
      return response.data.data || [];
    },
    enabled: Boolean(selectedWorkspaceId && isMainAdmin),
  });

  const currentQuery = useQuery({
    queryKey: ["current-manager-assignments", selectedWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/manager-assignments/current`,
      );
      return response.data.data || [];
    },
    enabled: Boolean(selectedWorkspaceId && isMainAdmin),
  });

  const historyQuery = useQuery({
    queryKey: ["manager-assignment-history", selectedWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/manager-assignments`,
      );
      return response.data.data || [];
    },
    enabled: Boolean(selectedWorkspaceId && isMainAdmin),
  });

  const assignManager = useMutation({
    mutationFn: async () => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/manager-assignments`,
        {
          membershipId,
          managerType,
          effectiveFrom,
        },
      );

      return response.data.data;
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["current-manager-assignments", selectedWorkspaceId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["manager-assignment-history", selectedWorkspaceId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["workspace-members", selectedWorkspaceId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["workspaces"],
        }),
      ]);

      setMembershipId("");

      toast.success(
        result?.effectiveImmediately
          ? "Manager assigned successfully."
          : "Manager assignment scheduled successfully.",
      );
    },
    onError: (error) => toast.error(getError(error)),
  });

  const editManager = useMutation({
    mutationFn: async () => {
      const response = await api.patch(
        `/workspaces/${selectedWorkspaceId}/manager-assignments/${editingAssignment.id}`,
        {
          membershipId: editMembershipId,
          effectiveFrom: editEffectiveFrom,
        },
      );

      return response.data.data;
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["current-manager-assignments", selectedWorkspaceId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["manager-assignment-history", selectedWorkspaceId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["workspaces"],
        }),
      ]);

      setEditingAssignment(null);
      setEditMembershipId("");
      setEditEffectiveFrom("");

      toast.success(
        result?.effectiveImmediately
          ? "Scheduled assignment changed to immediate."
          : "Scheduled assignment updated.",
      );
    },
    onError: (error) => toast.error(getError(error)),
  });

  const cancelManager = useMutation({
    mutationFn: async ({ assignmentId, reason }) => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/manager-assignments/${assignmentId}/cancel`,
        { reason },
      );

      return response.data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["current-manager-assignments", selectedWorkspaceId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["manager-assignment-history", selectedWorkspaceId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["workspaces"],
        }),
      ]);

      toast.success("Scheduled assignment cancelled.");
    },
    onError: (error) => toast.error(getError(error)),
  });

  if (!selectedWorkspaceId) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <Users className="mx-auto mb-3 text-slate-400" size={30} />
        <h2 className="font-bold text-slate-900">No workspace selected</h2>
        <p className="mt-2 text-sm text-slate-500">
          Select or create a workspace before managing assignments.
        </p>
      </div>
    );
  }

  if (!isMainAdmin) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <ShieldCheck className="mx-auto mb-3 text-amber-600" size={32} />
        <h2 className="text-lg font-bold text-slate-900">
          Main Admin access required
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
          Only the Main Admin can assign managers and view manager assignment
          history.
        </p>
      </div>
    );
  }

  const members = membersQuery.data || [];
  const activeMembers = members.filter((member) => member.status === "ACTIVE");
  const assignments = historyQuery.data || [];
  const currentManagers = currentQuery.data || [];

  const currentMealManager = currentManagers.find(
    (assignment) => assignment.managerType === "MEAL_MANAGER",
  );
  const currentRiceManager = currentManagers.find(
    (assignment) => assignment.managerType === "RICE_MANAGER",
  );

  function handleSubmit(event) {
    event.preventDefault();

    if (!membershipId) {
      toast.error("Select a resident first.");
      return;
    }

    if (!effectiveFrom) {
      toast.error("Select an effective date.");
      return;
    }

    const selectedMember = activeMembers.find(
      (member) => member.id === membershipId,
    );

    if (!selectedMember) {
      toast.error("Select an active resident.");
      return;
    }

    const existing = assignments.find(
      (assignment) =>
        assignment.managerType === managerType &&
        assignment.membershipId === membershipId &&
        assignment.isCurrent &&
        effectiveFrom <= getToday(),
    );

    if (existing) {
      toast.error("This resident already holds this manager role.");
      return;
    }

    assignManager.mutate();
  }

  return (
    <div className="space-y-7">
      <section>
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <ShieldCheck size={16} />
          Workspace administration
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Manager assignments
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
          Assign Meal Managers and Rice Managers, schedule future changes, and
          review the complete assignment history.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Active residents
            </span>
            <Users size={19} className="text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {membersQuery.isLoading ? "—" : activeMembers.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Eligible for manager assignment
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Current manager roles
            </span>
            <ShieldCheck size={19} className="text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {(currentMealManager ? 1 : 0) + (currentRiceManager ? 1 : 0)}
            <span className="ml-1 text-base font-medium text-slate-400">
              / 2
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Meal Manager and Rice Manager
          </p>
        </div>
      </section>

      {currentQuery.isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not load current managers: {getError(currentQuery.error)}
        </div>
      )}

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Current managers</h2>
          <p className="mt-1 text-sm text-slate-500">
            Current assignments and the next scheduled manager for each role.
          </p>
        </div>

        {currentQuery.isLoading || historyQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <ManagerCard type="MEAL_MANAGER" assignments={assignments} />
            <ManagerCard type="RICE_MANAGER" assignments={assignments} />
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">Assign a manager</h2>
            <p className="mt-1 text-sm leading-5 text-slate-500">
              Choose an active resident, manager role, and effective date.
            </p>
          </div>
        </div>

        {membersQuery.isLoading ? (
          <p className="mt-6 text-sm text-slate-500">Loading residents...</p>
        ) : membersQuery.isError ? (
          <p className="mt-6 text-sm text-red-600">
            Could not load residents: {getError(membersQuery.error)}
          </p>
        ) : activeMembers.length === 0 ? (
          <div className="mt-6 rounded-xl bg-slate-50 p-5 text-center">
            <Users className="mx-auto mb-2 text-slate-300" size={25} />
            <p className="text-sm font-semibold text-slate-700">
              No active residents available
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Approve or activate a resident before assigning a manager role.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="manager-membership"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Select resident
                </label>
                <select
                  id="manager-membership"
                  required
                  value={membershipId}
                  onChange={(event) => setMembershipId(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Choose an active resident</option>
                  {activeMembers.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.user?.name || "Unknown resident"}
                      {member.user?.email ? ` — ${member.user.email}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="manager-type"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Manager role
                </label>
                <select
                  id="manager-type"
                  value={managerType}
                  onChange={(event) => setManagerType(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="MEAL_MANAGER">Meal Manager</option>
                  <option value="RICE_MANAGER">Rice Manager</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="manager-effective-date"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Effective from
                </label>
                <input
                  id="manager-effective-date"
                  type="date"
                  required
                  value={effectiveFrom}
                  onChange={(event) => setEffectiveFrom(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <CalendarDays
                  size={17}
                  className="mt-0.5 shrink-0 text-blue-600"
                />
                <p className="text-xs leading-5 text-blue-800">
                  If the date is today or earlier, the assignment takes effect
                  immediately. A future date schedules the assignment to begin
                  on that date.
                </p>
              </div>

              <button
                type="submit"
                disabled={
                  assignManager.isPending ||
                  !membershipId ||
                  !effectiveFrom ||
                  membersQuery.isLoading
                }
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShieldCheck size={16} />
                {assignManager.isPending ? "Saving..." : "Assign manager"}
              </button>
            </div>

            {assignManager.isError && (
              <p className="text-sm text-red-600">
                {getError(assignManager.error)}
              </p>
            )}
          </form>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="font-bold text-slate-900">Assignment history</h2>
            <p className="mt-1 text-xs text-slate-500">
              Current, scheduled, and previous manager assignments.
            </p>
          </div>
          <History size={20} className="text-slate-400" />
        </div>

        {historyQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading assignment history...
          </div>
        ) : historyQuery.isError ? (
          <div className="p-8 text-center text-sm text-red-600">
            {getError(historyQuery.error)}
          </div>
        ) : assignments.length === 0 ? (
          <div className="p-10 text-center">
            <ShieldCheck className="mx-auto mb-3 text-slate-300" size={30} />
            <p className="font-semibold text-slate-800">
              No manager assignments yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Your first manager assignment will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Resident</th>
                  <th className="px-5 py-4 font-semibold">Manager role</th>
                  <th className="px-5 py-4 font-semibold">Effective from</th>
                  <th className="px-5 py-4 font-semibold">Effective to</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((assignment) => (
                  <tr key={assignment.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-slate-800">
                        {getResidentName(assignment)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {getResidentEmail(assignment)}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">
                      {MANAGER_TYPES[assignment.managerType]?.label ||
                        assignment.managerType}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">
                      {formatDate(assignment.effectiveFrom)}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">
                      {formatDate(assignment.effectiveTo)}
                    </td>
                    <td className="px-5 py-4">
                      <AssignmentStatus assignment={assignment} />
                    </td>
                    <td className="px-5 py-4">
                      {assignment.isScheduled && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAssignment(assignment);
                              setEditMembershipId(assignment.membershipId);
                              setEditEffectiveFrom(
                                new Date(assignment.effectiveFrom)
                                  .toISOString()
                                  .slice(0, 10),
                              );
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            <Pencil size={13} />
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={cancelManager.isPending}
                            onClick={() => {
                              const reason = window.prompt(
                                "Why are you cancelling this scheduled assignment? (Minimum 5 characters)",
                              );

                              if (reason === null) return;

                              if (reason.trim().length < 5) {
                                toast.error(
                                  "Please enter a reason of at least 5 characters.",
                                );
                                return;
                              }

                              cancelManager.mutate({
                                assignmentId: assignment.id,
                                reason: reason.trim(),
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <XCircle size={13} />
                            Cancel
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editingAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Edit scheduled assignment
              </h2>

              <button
                type="button"
                onClick={() => setEditingAssignment(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <XCircle size={20} />
              </button>
            </div>

            <p className="mt-2 text-sm text-slate-500">
              Change the manager or date. Selecting today makes the assignment
              effective immediately.
            </p>

            <form
              className="mt-5 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();

                if (!editMembershipId || !editEffectiveFrom) {
                  toast.error("Select a resident and effective date.");
                  return;
                }

                editManager.mutate();
              }}
            >
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Resident
                </label>

                <select
                  required
                  value={editMembershipId}
                  onChange={(event) => setEditMembershipId(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"
                >
                  <option value="">Select resident</option>

                  {activeMembers.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.user?.name || "Unknown resident"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Effective date
                </label>

                <input
                  type="date"
                  required
                  value={editEffectiveFrom}
                  onChange={(event) => setEditEffectiveFrom(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"
                />
              </div>

              <button
                type="button"
                onClick={() => setEditEffectiveFrom(getToday())}
                className="text-sm font-semibold text-blue-700 hover:underline"
              >
                Set effective immediately
              </button>

              {editManager.isError && (
                <p className="text-sm text-red-600">
                  {getError(editManager.error)}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingAssignment(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={editManager.isPending}
                  className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {editManager.isPending ? "Updating..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
