import {
  AlertCircle,
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  Utensils,
  Wallet,
  Wheat,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../contexts/useAuth";
import { useWorkspace } from "../../contexts/useWorkspace";
import CreateWorkspaceDialog from "../../features/workspaces/CreateWorkspaceDialog";

const navigation = [
  { label: "Overview", path: "/app", icon: LayoutDashboard },
  { label: "Residents", path: "/app/residents", icon: Users },
  {
    label: "Manager assignments",
    path: "/app/manager-assignments",
    icon: ShieldCheck,
  },
  { label: "Meal management", path: "/app/meals", icon: Utensils },
  {
    label: "Monthly cycles",
    path: "/app/monthly-cycles",
    icon: CalendarDays,
  },
  { label: "Finance & expenses", path: "/app/finance", icon: Wallet },
  { label: "Rice management", path: "/app/rice", icon: Wheat },
  { label: "Settlements", path: "/app/settlements", icon: Receipt },
  { label: "Reports & analytics", path: "/app/reports", icon: FileBarChart },
  { label: "Settings", path: "/app/settings", icon: Settings },
];

function getRoleLabel(roles = []) {
  const labels = {
    MAIN_ADMIN: "Main Admin",
    MEAL_MANAGER: "Meal Manager",
    RICE_MANAGER: "Rice Manager",
    RESIDENT: "Resident",
  };

  return roles.map((role) => labels[role] || role).join(" · ");
}

// function SidebarContent({ mobile = false, onNavigate, onCreateWorkspace }) {
function SidebarContent({ onNavigate, onCreateWorkspace }) {
  const {
    workspaces,
    selectedWorkspace,
    selectedWorkspaceId,
    selectWorkspace,
    isLoading,
    isError,
    refetch,
  } = useWorkspace();

  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);

  const currentWorkspace = selectedWorkspace?.workspace;
  const roles = selectedWorkspace?.roles || [];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-19 items-center gap-3 border-b border-white/10 px-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-cyan-400 to-blue-600 shadow-lg shadow-blue-950/30">
          <Building2 size={21} className="text-white" />
        </div>
        <div>
          <p className="text-lg font-bold tracking-tight text-white">
            HostelFlow
          </p>
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
            Management system
          </p>
        </div>
      </div>

      <div className="relative border-b border-white/10 p-4">
        <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          Current workspace
        </p>

        <button
          type="button"
          onClick={() => setWorkspaceMenuOpen((value) => !value)}
          aria-expanded={workspaceMenuOpen}
          className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/6 p-3 text-left transition hover:border-white/20 hover:bg-white/[0.1]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-400/15 text-cyan-300">
            <Building2 size={18} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {isLoading
                ? "Loading workspaces..."
                : currentWorkspace?.name || "No workspace"}
            </p>
            <p className="truncate text-xs text-slate-400">
              {currentWorkspace
                ? getRoleLabel(roles)
                : "Create or join a workspace"}
            </p>
          </div>

          <ChevronDown
            size={16}
            className={`shrink-0 text-slate-400 transition-transform ${
              workspaceMenuOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        <AnimatePresence>
          {workspaceMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 7, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 7, scale: 0.98 }}
              className="absolute left-4 right-4 top-full z-50 mt-2 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-2xl shadow-black/30"
            >
              <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Your workspaces
              </p>

              {isLoading && (
                <p className="px-3 py-3 text-sm text-slate-400">
                  Loading workspaces...
                </p>
              )}

              {isError && (
                <div className="p-3">
                  <div className="mb-2 flex items-center gap-2 text-sm text-red-300">
                    <AlertCircle size={15} />
                    Could not load workspaces.
                  </div>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="flex items-center gap-2 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    <RefreshCw size={13} />
                    Try again
                  </button>
                </div>
              )}

              {!isLoading && !isError && workspaces.length === 0 && (
                <p className="px-3 py-3 text-sm text-slate-400">
                  You have not joined any workspaces yet.
                </p>
              )}

              {!isLoading &&
                !isError &&
                workspaces.map((item) => {
                  const workspace = item.workspace;
                  const active = workspace.id === selectedWorkspaceId;

                  return (
                    <button
                      key={workspace.id}
                      type="button"
                      onClick={() => {
                        selectWorkspace(workspace.id);
                        setWorkspaceMenuOpen(false);
                        onNavigate?.();
                      }}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition ${
                        active
                          ? "bg-cyan-400/10 text-cyan-200"
                          : "text-slate-300 hover:bg-white/6"
                      }`}
                    >
                      <Building2 size={16} className="shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {workspace.name}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {getRoleLabel(item.roles)}
                        </span>
                      </span>
                      {active && <Check size={16} />}
                    </button>
                  );
                })}

              <div className="my-2 border-t border-white/10" />

              <button
                type="button"
                onClick={() => {
                  setWorkspaceMenuOpen(false);
                  onCreateWorkspace();
                  onNavigate?.();
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/10"
              >
                <Plus size={16} />
                Create workspace
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          Workspace menu
        </p>

        <nav className="space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/app"}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-all ${
                    isActive
                      ? "bg-linear-to-r from-cyan-500/20 to-blue-500/10 text-cyan-200 shadow-inner shadow-cyan-400/5"
                      : "text-slate-400 hover:bg-white/6 hover:text-white"
                  }`
                }
              >
                <Icon size={18} className="shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/4 p-3">
          <p className="text-xs font-semibold text-slate-300">HostelFlow</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Transparent hostel management
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const pageTitle =
    navigation.find((item) =>
      item.path === "/app"
        ? location.pathname === "/app"
        : location.pathname.startsWith(item.path),
    )?.label || "Overview";

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    try {
      await logout();
      toast.success("Signed out successfully.");
      navigate("/login", { replace: true });
    } catch {
      toast.error("Could not complete sign out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[270px] bg-[#101b2d] lg:block">
        <SidebarContent
          onCreateWorkspace={() => setCreateWorkspaceOpen(true)}
        />
      </aside>

      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close navigation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="fixed inset-y-0 left-0 z-50 w-70 bg-[#101b2d] shadow-2xl lg:hidden"
            >
              <div className="absolute right-3 top-5 z-10">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X size={19} />
                </button>
              </div>
              <SidebarContent
                mobile
                onNavigate={() => setMobileMenuOpen(false)}
                onCreateWorkspace={() => setCreateWorkspaceOpen(true)}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="min-h-screen lg:pl-[270px]">
        <header className="sticky top-0 z-30 flex h-19 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu size={21} />
            </button>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {pageTitle}
              </p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Manage your hostel with confidence.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              aria-label="Notifications"
              title="Notifications"
              className="relative rounded-xl border border-slate-200 p-2.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <Bell size={18} />
            </button>

            <div className="hidden h-8 w-px bg-slate-200 sm:block" />

            <div className="hidden text-right sm:block">
              <p className="max-w-40 truncate text-sm font-semibold text-slate-800">
                {user?.name || "User"}
              </p>
              <p className="max-w-40 truncate text-xs text-slate-500">
                {user?.email || ""}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">
                {loggingOut ? "Signing out..." : "Sign out"}
              </span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-7 lg:p-9">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 9 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.2 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <CreateWorkspaceDialog
        open={createWorkspaceOpen}
        onClose={() => setCreateWorkspaceOpen(false)}
      />
    </div>
  );
}
