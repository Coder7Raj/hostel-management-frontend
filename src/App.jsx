import { Construction } from "lucide-react";
import { motion } from "motion/react";
import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./components/auth/ProtectedRoute";
import PublicRoute from "./components/auth/PublicRoute";
import AppLayout from "./components/layout/AppLayout";
import AuthPage from "./features/auth/AuthPage";
import DashboardPage from "./features/dashboard/DashboardPage";
import JoinInvitationPage from "./features/invitations/JoinInvitationPage";
import ManagerAssignmentsPage from "./features/manager-assignments/ManagerAssignmentsPage";
import MealsPage from "./features/meals/MealsPage";
import MonthlyCyclesPage from "./features/monthly-cycles/MonthlyCyclesPage";
import ResidentsPage from "./features/residents/ResidentsPage";

function ModulePlaceholder({ title }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white px-6 text-center shadow-sm"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
        <Construction className="h-7 w-7" />
      </div>

      <h1 className="mt-5 text-xl font-bold text-slate-900">{title}</h1>

      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
        This module will be implemented and connected to the backend in its
        dedicated development stage.
      </p>
    </motion.div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
      </Route>

      <Route path="/join" element={<JoinInvitationPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="residents" element={<ResidentsPage />} />
          <Route
            path="manager-assignments"
            element={<ManagerAssignmentsPage />}
          />

          <Route path="meals" element={<MealsPage />} />
          <Route path="monthly-cycles" element={<MonthlyCyclesPage />} />
          <Route
            path="finance"
            element={<ModulePlaceholder title="Finance & expenses" />}
          />
          <Route
            path="rice"
            element={<ModulePlaceholder title="Rice management" />}
          />
          <Route
            path="settlements"
            element={<ModulePlaceholder title="Settlements" />}
          />
          <Route
            path="reports"
            element={<ModulePlaceholder title="Reports & analytics" />}
          />
          <Route
            path="settings"
            element={<ModulePlaceholder title="Settings" />}
          />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/app" replace />} />
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}
