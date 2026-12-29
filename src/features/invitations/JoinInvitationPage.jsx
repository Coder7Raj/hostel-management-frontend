import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CheckCircle2,
  Clock,
  Link2,
  ShieldCheck,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../contexts/useAuth";
import { useWorkspace } from "../../contexts/useWorkspace";
import { api } from "../../lib/api";

export default function JoinInvitationPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const { isAuthenticated, loading } = useAuth();
  const { selectWorkspace } = useWorkspace();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const started = useRef(false);

  const joinMutation = useMutation({
    mutationFn: async (invitationToken) => {
      const response = await api.post("/invitations/accept", {
        token: invitationToken,
      });

      return response.data.data;
    },
    onSuccess: async (result) => {
      const membershipStatus = result?.membership?.status;

      if (membershipStatus === "ACTIVE") {
        await queryClient.invalidateQueries({
          queryKey: ["workspaces"],
        });

        if (result.workspace?.id) {
          selectWorkspace(result.workspace.id);
        }

        toast.success("You joined the workspace successfully.");
        navigate("/app", { replace: true });
        return;
      }

      if (membershipStatus === "PENDING") {
        toast.success("Your join request has been submitted.");
        return;
      }

      toast.success(result?.message || "Invitation accepted.");
      navigate("/app", { replace: true });
    },
    onError: (error) => {
      started.current = false;
      toast.error(
        error?.response?.data?.message ||
          "Unable to accept this invitation. The link may be invalid or expired.",
      );
    },
  });

  const acceptInvitation = joinMutation.mutate;
  const invitationAccepted = joinMutation.isSuccess;

  useEffect(() => {
    if (
      !loading &&
      isAuthenticated &&
      token &&
      !started.current &&
      !invitationAccepted
    ) {
      started.current = true;
      acceptInvitation(token);
    }
  }, [loading, isAuthenticated, token, acceptInvitation, invitationAccepted]);

  const joinPath = token
    ? `/join?${new URLSearchParams({ token }).toString()}`
    : "/join";

  const loginPath = `/login?returnTo=${encodeURIComponent(joinPath)}`;
  const registerPath = `/register?returnTo=${encodeURIComponent(joinPath)}`;

  if (!token) {
    return (
      <InvitationShell>
        <Link2 size={32} className="mx-auto text-amber-500" />
        <h1 className="mt-5 text-xl font-bold text-slate-900">
          Invitation link is incomplete
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          This invitation does not contain a valid token. Ask the workspace
          administrator for a new invitation link.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
        >
          Go to sign in
        </Link>
      </InvitationShell>
    );
  }

  if (loading) {
    return (
      <InvitationShell>
        <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p className="mt-5 text-sm text-slate-500">Checking your account...</p>
      </InvitationShell>
    );
  }

  if (!isAuthenticated) {
    return (
      <InvitationShell>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <Building2 size={27} />
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">
          You've been invited!
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          Sign in to your HostelFlow account or create a new account to continue
          joining this workspace.
        </p>

        <div className="mt-7 grid gap-3">
          <Link
            to={loginPath}
            className="flex h-12 items-center justify-center rounded-xl bg-slate-900 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            Sign in and join
          </Link>

          <Link
            to={registerPath}
            className="flex h-12 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Create account and join
          </Link>
        </div>

        <div className="mt-7 flex items-center justify-center gap-2 text-xs text-slate-400">
          <ShieldCheck size={15} />
          Secure invitation acceptance
        </div>
      </InvitationShell>
    );
  }

  if (
    joinMutation.isPending ||
    (!joinMutation.isError && !joinMutation.isSuccess)
  ) {
    return (
      <InvitationShell>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <Building2 size={27} />
        </div>
        <h1 className="mt-5 text-xl font-bold text-slate-900">
          Accepting your invitation
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Please wait while we connect your account to the workspace.
        </p>
        <div className="mx-auto mt-6 h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
      </InvitationShell>
    );
  }

  if (joinMutation.isSuccess) {
    const result = joinMutation.data;

    if (result?.membership?.status === "PENDING") {
      return (
        <InvitationShell>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <Clock size={27} />
          </div>
          <h1 className="mt-5 text-xl font-bold text-slate-900">
            Approval pending
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Your request to join has been submitted. The workspace Main Admin
            must approve your membership before you can access it.
          </p>
          <Link
            to="/app"
            className="mt-6 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
          >
            Go to dashboard
          </Link>
        </InvitationShell>
      );
    }

    return (
      <InvitationShell>
        <CheckCircle2 size={38} className="mx-auto text-emerald-600" />
        <h1 className="mt-5 text-xl font-bold text-slate-900">
          Invitation accepted
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          You have successfully joined the workspace.
        </p>
        <Link
          to="/app"
          className="mt-6 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
        >
          Open dashboard
        </Link>
      </InvitationShell>
    );
  }

  return (
    <InvitationShell>
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <Link2 size={27} />
      </div>
      <h1 className="mt-5 text-xl font-bold text-slate-900">
        Could not accept invitation
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        {joinMutation.error?.response?.data?.message ||
          "This invitation may be invalid, expired, disabled, or already used."}
      </p>
      <button
        type="button"
        onClick={() => {
          started.current = false;
          joinMutation.mutate(token);
        }}
        className="mt-6 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
      >
        Try again
      </button>
    </InvitationShell>
  );
}

function InvitationShell({ children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb] px-4 py-10">
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5 sm:p-10"
      >
        {children}
        <div className="mt-9 border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold tracking-wide text-slate-400">
            HOSTELFLOW · HOSTEL MANAGEMENT
          </p>
        </div>
      </motion.section>
    </main>
  );
}
