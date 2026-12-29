import { Navigate, Outlet, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/useAuth";

export default function PublicRoute() {
  const { isAuthenticated, loading } = useAuth();
  const [searchParams] = useSearchParams();

  const requestedReturnTo = searchParams.get("returnTo");

  const returnTo =
    requestedReturnTo?.startsWith("/") && !requestedReturnTo.startsWith("//")
      ? requestedReturnTo
      : "/app";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-muted border-t-primary" />
      </div>
    );
  }

  return isAuthenticated ? <Navigate to={returnTo} replace /> : <Outlet />;
}
