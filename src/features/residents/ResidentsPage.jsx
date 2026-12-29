import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Clock3,
  Copy,
  Link2,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useWorkspace } from "../../contexts/useWorkspace";
import { api } from "../../lib/api";

function getError(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function toDateInput(value) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function getMemberEditValues(member) {
  return {
    status: member.status || "ACTIVE",
    officialJoiningDate: toDateInput(member.officialJoiningDate),
    firstMealDate: toDateInput(member.firstMealDate),
    officialLeavingDate: toDateInput(member.officialLeavingDate),
    lastMealDate: toDateInput(member.lastMealDate),
  };
}

function StatusBadge({ status }) {
  const styles = {
    ACTIVE: "bg-emerald-50 text-emerald-700",
    PENDING: "bg-amber-50 text-amber-700",
    REJECTED: "bg-red-50 text-red-700",
    INACTIVE: "bg-slate-100 text-slate-600",
    LEFT: "bg-red-50 text-red-700",
    CREATED: "bg-blue-50 text-blue-700",
    DISABLED: "bg-red-50 text-red-700",
    EXPIRED: "bg-amber-50 text-amber-700",
    EXHAUSTED: "bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status || "UNKNOWN"}
    </span>
  );
}

function RoleBadges({ roles = [] }) {
  const labels = {
    MAIN_ADMIN: "Main Admin",
    MEAL_MANAGER: "Meal Manager",
    RICE_MANAGER: "Rice Manager",
    RESIDENT: "Resident",
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {roles.map((item) => {
        const role = typeof item === "string" ? item : item.role;

        return (
          <span
            key={role}
            className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600"
          >
            {labels[role] || role}
          </span>
        );
      })}
    </div>
  );
}

export default function ResidentsPage() {
  const queryClient = useQueryClient();

  const { selectedWorkspace, selectedWorkspaceId } = useWorkspace();

  const roles = selectedWorkspace?.roles || [];
  const isMainAdmin = roles.includes("MAIN_ADMIN");

  const [inviteOpen, setInviteOpen] = useState(false);
  const [expiresInDays, setExpiresInDays] = useState("7");
  const [maxUses, setMaxUses] = useState("1");
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [createdInvitation, setCreatedInvitation] = useState(null);

  const [editingMember, setEditingMember] = useState(null);
  const [memberForm, setMemberForm] = useState({
    status: "ACTIVE",
    officialJoiningDate: "",
    firstMealDate: "",
    officialLeavingDate: "",
    lastMealDate: "",
  });

  const [rejectingMember, setRejectingMember] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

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

  const invitationsQuery = useQuery({
    queryKey: ["workspace-invitations", selectedWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspaceId}/invitations`,
      );
      return response.data.data || [];
    },
    enabled: Boolean(selectedWorkspaceId && isMainAdmin),
  });

  const createInvitation = useMutation({
    mutationFn: async () => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/invitations`,
        {
          expiresInDays: Number(expiresInDays),
          maxUses: Number(maxUses),
          requiresApproval,
        },
      );

      return response.data.data;
    },
    onSuccess: async (data) => {
      setCreatedInvitation(data);
      setInviteOpen(false);

      await queryClient.invalidateQueries({
        queryKey: ["workspace-invitations", selectedWorkspaceId],
      });

      toast.success("Invitation link created.");
    },
    onError: (error) => toast.error(getError(error)),
  });

  const disableInvitation = useMutation({
    mutationFn: async (invitationId) => {
      await api.patch(
        `/workspaces/${selectedWorkspaceId}/invitations/${invitationId}/disable`,
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["workspace-invitations", selectedWorkspaceId],
      });
      toast.success("Invitation disabled.");
    },
    onError: (error) => toast.error(getError(error)),
  });

  const updateMember = useMutation({
    mutationFn: async ({ membershipId, values }) => {
      const payload = { status: values.status };

      if (values.officialJoiningDate) {
        payload.officialJoiningDate = values.officialJoiningDate;
      }

      if (values.firstMealDate) {
        payload.firstMealDate = values.firstMealDate;
      }

      if (values.officialLeavingDate) {
        payload.officialLeavingDate = values.officialLeavingDate;
      }

      if (values.lastMealDate) {
        payload.lastMealDate = values.lastMealDate;
      }

      const response = await api.patch(
        `/workspaces/${selectedWorkspaceId}/members/${membershipId}`,
        payload,
      );

      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["workspace-members", selectedWorkspaceId],
      });

      setEditingMember(null);
      toast.success("Resident membership updated.");
    },
    onError: (error) => toast.error(getError(error)),
  });

  const approveMember = useMutation({
    mutationFn: async (membershipId) => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/members/${membershipId}/approve`,
      );

      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["workspace-members", selectedWorkspaceId],
      });

      await queryClient.invalidateQueries({
        queryKey: ["workspaces"],
      });

      toast.success("Membership approved successfully.");
    },
    onError: (error) => toast.error(getError(error)),
  });

  const rejectMember = useMutation({
    mutationFn: async ({ membershipId, reason }) => {
      const response = await api.post(
        `/workspaces/${selectedWorkspaceId}/members/${membershipId}/reject`,
        reason ? { reason } : {},
      );

      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["workspace-members", selectedWorkspaceId],
      });

      setRejectingMember(null);
      setRejectionReason("");

      toast.success("Membership request rejected.");
    },
    onError: (error) => toast.error(getError(error)),
  });

  function openMemberEditor(member) {
    setEditingMember(member);
    setMemberForm(getMemberEditValues(member));
  }

  function handleMemberUpdate(event) {
    event.preventDefault();

    if (
      memberForm.status === "LEFT" &&
      (!memberForm.officialLeavingDate || !memberForm.lastMealDate)
    ) {
      toast.error(
        "Leaving date and last meal date are required when marking a resident as LEFT.",
      );
      return;
    }

    if (
      memberForm.officialJoiningDate &&
      memberForm.firstMealDate &&
      memberForm.firstMealDate < memberForm.officialJoiningDate
    ) {
      toast.error(
        "First meal date cannot be before the official joining date.",
      );
      return;
    }

    if (
      memberForm.officialLeavingDate &&
      memberForm.lastMealDate &&
      memberForm.lastMealDate > memberForm.officialLeavingDate
    ) {
      toast.error("Last meal date cannot be after the official leaving date.");
      return;
    }

    updateMember.mutate({
      membershipId: editingMember.id,
      values: memberForm,
    });
  }

  function handleApprove(member) {
    const name = member.user?.name || "this resident";

    if (
      window.confirm(
        `Approve ${name}'s membership request? They will become an active workspace member.`,
      )
    ) {
      approveMember.mutate(member.id);
    }
  }

  function handleReject(event) {
    event.preventDefault();

    if (!rejectingMember) return;

    rejectMember.mutate({
      membershipId: rejectingMember.id,
      reason: rejectionReason.trim(),
    });
  }

  async function copyInvitation(url) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Invitation link copied.");
    } catch {
      toast.error("Could not copy the link. Please copy it manually.");
    }
  }

  if (!selectedWorkspaceId) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <Users className="mx-auto mb-3 text-slate-400" size={30} />
        <h2 className="font-bold text-slate-900">No workspace selected</h2>
        <p className="mt-2 text-sm text-slate-500">
          Select or create a workspace before managing residents.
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
          Only the Main Admin can view the complete member list and manage
          workspace invitations.
        </p>
      </div>
    );
  }

  const members = membersQuery.data || [];
  const invitations = invitationsQuery.data || [];
  const pendingMembers = members.filter(
    (member) => member.status === "PENDING",
  );
  const activeMembers = members.filter((member) => member.status === "ACTIVE");

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Users size={16} />
            Workspace management
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Residents & invitations
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage members, approve requests, and invite people to your
            workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreatedInvitation(null);
            setInviteOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700"
        >
          <Plus size={17} />
          Create invitation
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total members
            </span>
            <Users size={19} className="text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {membersQuery.isLoading ? "—" : members.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">Workspace memberships</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Active members
            </span>
            <UserRound size={19} className="text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {membersQuery.isLoading ? "—" : activeMembers.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Currently active residents
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Pending requests
            </span>
            <Clock3 size={19} className="text-amber-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {membersQuery.isLoading ? "—" : pendingMembers.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Waiting for admin approval
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Invitations
            </span>
            <Link2 size={19} className="text-violet-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {invitationsQuery.isLoading ? "—" : invitations.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Created invitation records
          </p>
        </div>
      </section>

      {createdInvitation?.invitationUrl && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-emerald-900">
                Invitation created successfully
              </h2>
              <p className="mt-1 text-sm text-emerald-800">
                Share this link with the person you want to invite.
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss invitation"
              onClick={() => setCreatedInvitation(null)}
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <XCircle size={18} />
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={createdInvitation.invitationUrl}
              className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none"
            />
            <button
              type="button"
              onClick={() => copyInvitation(createdInvitation.invitationUrl)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Copy size={16} />
              Copy link
            </button>
          </div>
        </section>
      )}

      {/* Pending member approval */}
      <section className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/50 p-5">
          <div>
            <div className="flex items-center gap-2">
              <Clock3 size={18} className="text-amber-600" />
              <h2 className="font-bold text-slate-900">Pending requests</h2>
              {pendingMembers.length > 0 && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                  {pendingMembers.length}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Review and approve or reject people requesting to join.
            </p>
          </div>

          <button
            type="button"
            onClick={() => membersQuery.refetch()}
            disabled={membersQuery.isFetching}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-amber-50 disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={membersQuery.isFetching ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {membersQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading pending requests...
          </div>
        ) : membersQuery.isError ? (
          <div className="p-8 text-center text-sm text-red-600">
            {getError(membersQuery.error)}
          </div>
        ) : pendingMembers.length === 0 ? (
          <div className="p-8 text-center">
            <Check className="mx-auto mb-3 text-emerald-500" size={30} />
            <p className="font-semibold text-slate-800">No pending requests</p>
            <p className="mt-1 text-sm text-slate-500">
              New membership requests will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingMembers.map((member) => (
              <div
                key={member.id}
                className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">
                      {member.user?.name || "Unknown resident"}
                    </p>
                    <StatusBadge status="PENDING" />
                  </div>

                  <p className="mt-1 text-sm text-slate-500">
                    {member.user?.email || "No email"}
                  </p>

                  {member.user?.phone && (
                    <p className="mt-1 text-xs text-slate-400">
                      {member.user.phone}
                    </p>
                  )}

                  <div className="mt-2">
                    <RoleBadges roles={member.roles} />
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    Request received: {formatDate(member.createdAt)}
                  </p>
                </div>

                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    disabled={approveMember.isPending || rejectMember.isPending}
                    onClick={() => handleApprove(member)}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Check size={15} />
                    Approve
                  </button>

                  <button
                    type="button"
                    disabled={approveMember.isPending || rejectMember.isPending}
                    onClick={() => {
                      setRejectingMember(member);
                      setRejectionReason("");
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <XCircle size={15} />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Workspace members */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="font-bold text-slate-900">Workspace members</h2>
            <p className="mt-1 text-xs text-slate-500">
              Members and their assigned workspace roles.
            </p>
          </div>

          <button
            type="button"
            onClick={() => membersQuery.refetch()}
            disabled={membersQuery.isFetching}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={membersQuery.isFetching ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {membersQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading workspace members...
          </div>
        ) : membersQuery.isError ? (
          <div className="p-8 text-center">
            <p className="text-sm text-red-600">
              {getError(membersQuery.error)}
            </p>
            <button
              type="button"
              onClick={() => membersQuery.refetch()}
              className="mt-3 text-sm font-semibold text-blue-600"
            >
              Try again
            </button>
          </div>
        ) : members.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="mx-auto mb-3 text-slate-300" size={30} />
            <p className="font-semibold text-slate-800">No members found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-225 text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Resident</th>
                  <th className="px-5 py-4 font-semibold">Roles</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 font-semibold">First meal date</th>
                  <th className="px-5 py-4 font-semibold">Joined</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => (
                  <tr
                    key={member.id}
                    className="transition hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-800">
                        {member.user?.name || "Unknown"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {member.user?.email || "No email"}
                      </p>
                      {member.user?.phone && (
                        <p className="mt-1 text-xs text-slate-400">
                          {member.user.phone}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <RoleBadges roles={member.roles} />
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={member.status} />
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">
                      {formatDate(member.firstMealDate)}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">
                      {formatDate(member.joinedAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {member.status !== "PENDING" &&
                        member.status !== "REJECTED" &&
                        !member.roles?.some(
                          (item) =>
                            (typeof item === "string" ? item : item.role) ===
                            "MAIN_ADMIN",
                        ) &&
                        member.id !== selectedWorkspace?.membershipId && (
                          <button
                            type="button"
                            onClick={() => openMemberEditor(member)}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Pencil size={14} />
                            Edit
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

      {/* Invitations */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="font-bold text-slate-900">Invitations</h2>
            <p className="mt-1 text-xs text-slate-500">
              Review, share, and disable invitation links.
            </p>
          </div>
          <Mail size={20} className="text-slate-400" />
        </div>

        {invitationsQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading invitations...
          </div>
        ) : invitationsQuery.isError ? (
          <div className="p-8 text-center text-sm text-red-600">
            {getError(invitationsQuery.error)}
          </div>
        ) : invitations.length === 0 ? (
          <div className="p-10 text-center">
            <Link2 className="mx-auto mb-3 text-slate-300" size={30} />
            <p className="font-semibold text-slate-800">
              No invitations created
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Create an invitation to let residents join.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {invitations.map((invitation) => (
              <div
                key={invitation.id}
                className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={invitation.status} />
                    {invitation.requiresApproval && (
                      <span className="text-xs text-amber-700">
                        Approval required
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {invitation.usedCount} / {invitation.maxUses} uses
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Expires: {formatDate(invitation.expiresAt)}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Created: {formatDate(invitation.createdAt)}
                  </p>
                </div>

                {invitation.status !== "DISABLED" &&
                  invitation.status !== "EXPIRED" &&
                  invitation.status !== "EXHAUSTED" && (
                    <button
                      type="button"
                      disabled={disableInvitation.isPending}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Disable this invitation? People will no longer be able to use it.",
                          )
                        ) {
                          disableInvitation.mutate(invitation.id);
                        }
                      }}
                      className="shrink-0 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      Disable invitation
                    </button>
                  )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create invitation modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Create invitation
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Configure how people can join.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <XCircle size={19} />
              </button>
            </div>

            <form
              className="mt-6 space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                createInvitation.mutate();
              }}
            >
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Invitation expiry
                </label>
                <select
                  value={expiresInDays}
                  onChange={(event) => setExpiresInDays(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-400"
                >
                  <option value="1">1 day</option>
                  <option value="3">3 days</option>
                  <option value="7">7 days</option>
                  <option value="14">14 days</option>
                  <option value="30">30 days</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Maximum uses
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  value={maxUses}
                  onChange={(event) => setMaxUses(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-400"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Choose between 1 and 100 uses.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4">
                <input
                  type="checkbox"
                  checked={requiresApproval}
                  onChange={(event) =>
                    setRequiresApproval(event.target.checked)
                  }
                  className="mt-1 h-4 w-4 accent-slate-900"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-800">
                    Require admin approval
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    New members remain pending until approved.
                  </span>
                </span>
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    createInvitation.isPending ||
                    Number(maxUses) < 1 ||
                    Number(maxUses) > 100
                  }
                  className="flex-1 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {createInvitation.isPending ? "Creating..." : "Create link"}
                </button>
              </div>

              {createInvitation.isError && (
                <p className="text-sm text-red-600">
                  {getError(createInvitation.error)}
                </p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Reject membership modal */}
      {rejectingMember && (
        <div className="fixed inset-0 z-110 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Reject membership request
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {rejectingMember.user?.name || "This resident"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRejectingMember(null);
                  setRejectionReason("");
                }}
                disabled={rejectMember.isPending}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
              >
                <XCircle size={19} />
              </button>
            </div>

            <form onSubmit={handleReject} className="mt-6 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Reason (optional)
                </label>
                <textarea
                  rows={4}
                  maxLength={500}
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  placeholder="Explain why this membership request is being rejected..."
                  className="w-full resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-red-400"
                />
                <p className="mt-1 text-right text-xs text-slate-400">
                  {rejectionReason.length}/500
                </p>
              </div>

              <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs leading-5 text-red-700">
                This request will be marked as REJECTED. The resident will not
                become an active workspace member.
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={rejectMember.isPending}
                  onClick={() => {
                    setRejectingMember(null);
                    setRejectionReason("");
                  }}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={rejectMember.isPending}
                  className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {rejectMember.isPending ? "Rejecting..." : "Reject request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit resident membership modal */}
      {editingMember && (
        <div className="fixed inset-0 z-110 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit resident membership
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {editingMember.user?.name || "Resident"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditingMember(null)}
                disabled={updateMember.isPending}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <XCircle size={19} />
              </button>
            </div>

            <form onSubmit={handleMemberUpdate} className="mt-6 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Membership status
                </label>
                <select
                  value={memberForm.status}
                  onChange={(event) =>
                    setMemberForm((current) => ({
                      ...current,
                      status: event.target.value,
                    }))
                  }
                  disabled={editingMember.status === "LEFT"}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-400 disabled:bg-slate-100"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="LEFT">Left</option>
                </select>

                {editingMember.status === "LEFT" && (
                  <p className="mt-1 text-xs text-amber-700">
                    A LEFT membership cannot be reactivated.
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Official joining date
                  </label>
                  <input
                    type="date"
                    value={memberForm.officialJoiningDate}
                    onChange={(event) =>
                      setMemberForm((current) => ({
                        ...current,
                        officialJoiningDate: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-400"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    First meal date
                  </label>
                  <input
                    type="date"
                    value={memberForm.firstMealDate}
                    onChange={(event) =>
                      setMemberForm((current) => ({
                        ...current,
                        firstMealDate: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-400"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Official leaving date
                  </label>
                  <input
                    type="date"
                    value={memberForm.officialLeavingDate}
                    onChange={(event) =>
                      setMemberForm((current) => ({
                        ...current,
                        officialLeavingDate: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-400"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Last meal date
                  </label>
                  <input
                    type="date"
                    value={memberForm.lastMealDate}
                    onChange={(event) =>
                      setMemberForm((current) => ({
                        ...current,
                        lastMealDate: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-400"
                  />
                </div>
              </div>

              {memberForm.status === "LEFT" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  Marking a resident as LEFT requires both leaving dates.
                  Complete their settlement through the Settlements section
                  separately.
                </div>
              )}

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  disabled={updateMember.isPending}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={updateMember.isPending}
                  className="flex-1 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {updateMember.isPending ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
