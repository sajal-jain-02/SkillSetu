import {
  Component,
  lazy,
  Suspense,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminRoute } from "@/components/auth/AdminRoute";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import { EntryPage } from "@/pages/EntryPage";
import { LoginPage } from "@/pages/LoginPage";
import { SignupPage } from "@/pages/SignupPage";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

class AppErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Failed to load this view.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Route error boundary caught an error:", error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-zinc-950 text-foreground flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-border bg-card/80 p-6 space-y-4 shadow-lg">
            <div className="space-y-1.5">
              <h1 className="text-base font-semibold text-foreground">
                Unable to load this view
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {this.state.errorMessage ??
                  "A network or application update error occurred while loading this page."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" size="sm" onClick={this.handleRetry}>
                Retry
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={this.handleReload}
              >
                Reload Page
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const DashboardPage = lazy(() =>
  import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const AssessmentsSetupPage = lazy(() =>
  import("@/pages/AssessmentsSetupPage").then((m) => ({
    default: m.AssessmentsSetupPage,
  }))
);
const AssessmentExamPage = lazy(() =>
  import("@/pages/AssessmentExamPage").then((m) => ({
    default: m.AssessmentExamPage,
  }))
);
const AssessmentResultPage = lazy(() =>
  import("@/pages/AssessmentResultPage").then((m) => ({
    default: m.AssessmentResultPage,
  }))
);
const GapsPage = lazy(() =>
  import("@/pages/GapsPage").then((m) => ({ default: m.GapsPage }))
);
const JobDescriptionPage = lazy(() =>
  import("@/pages/JobDescriptionPage").then((m) => ({
    default: m.JobDescriptionPage,
  }))
);
const ResumeAnalysisPage = lazy(() =>
  import("@/pages/ResumeAnalysisPage").then((m) => ({
    default: m.ResumeAnalysisPage,
  }))
);
const AdminPage = lazy(() =>
  import("@/pages/AdminPage").then((m) => ({ default: m.AdminPage }))
);

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppErrorBoundary>
          <Suspense
            fallback={
              <FullScreenLoader
                open
                title="Loading view"
                subtitle="Preparing workspace..."
              />
            }
          >
            <Routes>
              <Route path="/" element={<EntryPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />

              <Route element={<ProtectedRoute />}>
                {/* Distraction-free exam route without navbar */}
                <Route path="/assessments/:id" element={<AssessmentExamPage />} />

                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/assessments" element={<AssessmentsSetupPage />} />
                  <Route
                    path="/assessments/:id/result"
                    element={<AssessmentResultPage />}
                  />
                  <Route path="/gaps" element={<GapsPage />} />
                  <Route
                    path="/roles"
                    element={<Navigate to="/roles/jd" replace />}
                  />
                  <Route path="/roles/jd" element={<JobDescriptionPage />} />
                  <Route path="/roles/resume" element={<ResumeAnalysisPage />} />

                  <Route element={<AdminRoute />}>
                    <Route path="/admin" element={<AdminPage />} />
                  </Route>
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AppErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  );
}
