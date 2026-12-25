import { Navigate, Outlet } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ProtectedRoute() {
  const { session, user, loading, profileError, refreshProfile, signOut } =
    useAuth();

  if (loading) {
    return (
      <FullScreenLoader
        open
        title="Verifying session"
        subtitle="Checking your account access..."
      />
    );
  }

  if (!session) {
    return <Navigate to="/" replace />;
  }

  if (profileError && !user) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <CardTitle className="text-base">Unable to verify profile</CardTitle>
            </div>
            <CardDescription>{profileError}</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-3">
            <Button onClick={() => void refreshProfile()}>Retry</Button>
            <Button variant="outline" onClick={() => void signOut()}>
              Sign Out
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
