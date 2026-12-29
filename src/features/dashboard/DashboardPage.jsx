import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  FileBarChart,
  Plus,
  Receipt,
  Settings,
  Sparkles,
  Users,
  Utensils,
  Wallet,
  Wheat,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/useAuth";
import { useWorkspace } from "../../contexts/useWorkspace";
import CreateWorkspaceDialog from "../workspaces/CreateWorkspaceDialog";

const shortcuts = [
  {
    title: "Residents",
    description: "View and manage workspace members.",
    path: "/app/residents",
    icon: Users,
    color: "bg-blue-50 text-blue-600",
  },
  {
    title: "Meal management",
    description: "Manage daily meal plans and records.",
    path: "/app/meals",
    icon: Utensils,
    color: "bg-orange-50 text-orange-600",
  },
  {
    title: "Finance & expenses",
    description: "Review transactions and expenses.",
    path: "/app/finance",
    icon: Wallet,
    color: "bg-emerald-50 text-emerald-600",
  },
  {
    title: "Rice management",
    description: "Track rice deposits and balances.",
    path: "/app/rice",
    icon: Wheat,
    color: "bg-amber-50 text-amber-600",
  },
  {
    title: "Settlements",
    description: "Manage resident departure settlements.",
    path: "/app/settlements",
    icon: Receipt,
    color: "bg-violet-50 text-violet-600",
  },
  {
    title: "Reports & analytics",
    description: "Explore workspace reports.",
    path: "/app/reports",
    icon: FileBarChart,
    color: "bg-cyan-50 text-cyan-700",
  },
];

const roleLabels = {
  MAIN_ADMIN: "Main Admin",
  MEAL_MANAGER: "Meal Manager",
  RICE_MANAGER: "Rice Manager",
  RESIDENT: "Resident",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { workspaces, selectedWorkspace, isLoading, isError, refetch } =
    useWorkspace();

  const [createOpen, setCreateOpen] = useState(false);

  const workspace = selectedWorkspace?.workspace;
  const roles = selectedWorkspace?.roles || [];

  const firstName = user?.name?.trim()?.split(/\s+/)[0] || "there";

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl bg-slate-200"
            />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <Building2 size={22} />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Could not load your workspaces
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!workspaces.length || !workspace) {
    return (
      <>
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl bg-[#101b2d] px-6 py-12 text-white shadow-xl shadow-slate-900/10 sm:px-12 sm:py-16"
        >
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />
          <div className="absolute -bottom-32 right-1/3 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />

          <div className="relative max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold text-cyan-200">
              <Sparkles size={14} />
              Welcome to HostelFlow
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              Your hostel,
              <span className="block bg-gradient-to-r from-cyan-300 to-blue-300 bg-clip-text text-transparent">
                managed beautifully.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
              Hello {firstName}! Create your first workspace to start managing
              residents, meals, finances, rice records, and monthly accounts in
              one place.
            </p>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-lg transition hover:-translate-y-0.5 hover:bg-cyan-50"
            >
              <Plus size={18} />
              Create your workspace
            </button>
          </div>
        </motion.section>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <CheckCircle2 size={21} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">
                One workspace for your hostel
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Your workspace is where residents, managers, meal records,
                financial transactions, and monthly cycles are organized. You
                can invite residents after creating it.
              </p>
            </div>
          </div>
        </div>

        <CreateWorkspaceDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="space-y-8">
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#101b2d] via-[#162d49] to-[#124b66] px-6 py-9 text-white shadow-xl shadow-slate-900/10 sm:px-10 sm:py-11"
      >
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-300/15 blur-3xl" />
        <div className="absolute -bottom-32 right-1/3 h-64 w-64 rounded-full bg-blue-400/15 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-7 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-cyan-100">
              <Sparkles size={14} />
              Workspace overview
            </div>

            <p className="text-sm font-medium text-slate-300">
              Welcome back, {firstName}
            </p>

            <h1 className="mt-2 break-words text-3xl font-bold tracking-tight sm:text-4xl">
              {workspace.name}
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
              {workspace.description ||
                "Your hostel workspace is ready. Use the tools below to manage daily operations."}
            </p>
          </div>

          <div className="relative shrink-0 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <p className="text-xs font-medium text-slate-300">
              Your workspace role
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {roles.map((role) => (
                <span
                  key={role}
                  className="rounded-lg bg-cyan-300/15 px-3 py-1.5 text-xs font-semibold text-cyan-100"
                >
                  {roleLabels[role] || role}
                </span>
              ))}
            </div>
          </div>
        </div>
      </motion.section>

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Workspace tools
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Everything you need to manage your hostel.
            </p>
          </div>

          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500">
            {workspaces.length} workspace{workspaces.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shortcuts.map((item, index) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={item.path}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.045 }}
              >
                <Link
                  to={item.path}
                  className="group flex h-full min-h-[150px] flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/5"
                >
                  <div className="flex items-start justify-between">
                    <div className={`rounded-xl p-3 ${item.color}`}>
                      <Icon size={20} />
                    </div>
                    <ArrowUpRight
                      size={18}
                      className="text-slate-300 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-slate-700"
                    />
                  </div>

                  <div className="mt-5">
                    <h3 className="font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-1 text-sm leading-5 text-slate-500">
                      {item.description}
                    </p>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
            <Settings size={21} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-slate-900">Workspace information</h2>
            <p className="mt-1 text-sm text-slate-500">
              Basic settings for your current workspace.
            </p>

            <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-xs text-slate-400">Workspace name</p>
                <p className="mt-1 break-words text-sm font-semibold text-slate-800">
                  {workspace.name}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Workspace slug</p>
                <p className="mt-1 break-all text-sm font-semibold text-slate-800">
                  {workspace.slug}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Currency</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {workspace.currency}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Timezone</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {workspace.timezone}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Workspace status</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {workspace.status}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Rice low threshold</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {workspace.riceLowThresholdBowls} bowls
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
