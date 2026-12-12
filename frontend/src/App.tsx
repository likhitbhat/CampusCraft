import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { MainLayout, ProtectedRoute } from "@/components/layout/MainLayout";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { PageSkeleton } from "@/components/ui/skeleton";
import { AuthProvider } from "@/context/AuthContext";

const HomePage = lazy(() => import("@/pages/HomePage").then((m) => ({ default: m.HomePage })));
const AboutPage = lazy(() =>
  import("@/pages/AboutPage").then((m) => ({ default: m.AboutPage }))
);
const ServicesPage = lazy(() =>
  import("@/pages/ServicesPage").then((m) => ({ default: m.ServicesPage }))
);
const PricingPage = lazy(() =>
  import("@/pages/PricingPage").then((m) => ({ default: m.PricingPage }))
);
const HowItWorksPage = lazy(() =>
  import("@/pages/HowItWorksPage").then((m) => ({ default: m.HowItWorksPage }))
);
const ContactPage = lazy(() =>
  import("@/pages/ContactPage").then((m) => ({ default: m.ContactPage }))
);
const RegisterPage = lazy(() =>
  import("@/pages/RegisterPage").then((m) => ({ default: m.RegisterPage }))
);
const LoginPage = lazy(() =>
  import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const AdminLoginPage = lazy(() =>
  import("@/pages/AdminLoginPage").then((m) => ({ default: m.AdminLoginPage }))
);
const StudentDashboardPage = lazy(() =>
  import("@/pages/StudentDashboardPage").then((m) => ({ default: m.StudentDashboardPage }))
);
const SubmitProjectPage = lazy(() =>
  import("@/pages/SubmitProjectPage").then((m) => ({ default: m.SubmitProjectPage }))
);
const EnquiryDetailsPage = lazy(() =>
  import("@/pages/EnquiryDetailsPage").then((m) => ({ default: m.EnquiryDetailsPage }))
);
const AdminDashboardPage = lazy(() =>
  import("@/pages/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminEnquiriesPage = lazy(() =>
  import("@/pages/AdminEnquiriesPage").then((m) => ({ default: m.AdminEnquiriesPage }))
);
const AdminPricingPage = lazy(() =>
  import("@/pages/AdminPricingPage").then((m) => ({ default: m.AdminPricingPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import("@/pages/LegalPages").then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import("@/pages/LegalPages").then((m) => ({ default: m.TermsPage }))
);
const NotFoundPage = lazy(() =>
  import("@/pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <MainLayout>
            <ErrorBoundary>
              <Suspense fallback={<PageSkeleton />}>
              <Routes>
                {/* Public Pages */}
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/terms" element={<TermsPage />} />

                {/* Auth Pages */}
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />

                {/* Student Protected Pages */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute allowedRole="student">
                      <StudentDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/submit"
                  element={
                    <ProtectedRoute allowedRole="student">
                      <SubmitProjectPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/enquiries/:id"
                  element={
                    <ProtectedRoute allowedRole="student">
                      <EnquiryDetailsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Protected Pages */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRole="admin">
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/enquiries"
                  element={
                    <ProtectedRoute allowedRole="admin">
                      <AdminEnquiriesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/pricing"
                  element={
                    <ProtectedRoute allowedRole="admin">
                      <AdminPricingPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
              </Suspense>
            </ErrorBoundary>
          </MainLayout>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
