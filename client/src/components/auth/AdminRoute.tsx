import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";

export function AdminRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <FullScreenLoader
        open
        title="Verifying admin access"
        subtitle="Checking admin portal permissions..."
      />
    );
  }

  if (user?.role !== "ADMIN") {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
