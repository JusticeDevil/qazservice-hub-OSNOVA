import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { TechnicianAssignmentNotifications } from "@/components/notifications/TechnicianAssignmentNotifications";
import { ChiefApprovalNotifications } from "@/components/notifications/ChiefApprovalNotifications";
import LandingPage from "./pages/LandingPage";
import Auth from "./pages/Auth"; 
import Dashboard from "./pages/Dashboard";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import EquipmentPage from "./pages/Equipment";
import RequestsPage from "./pages/Requests";
import TeamPage from "./pages/Team";
import SettingsPage from "./pages/Settings";
import ProfilePage from "./pages/Profile";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const RootRedirect = () => {
  const { user, userRole, loading } = useAuth();

  // Пока проверяем сессию — показываем лендинг (главная для гостей)
  if (loading) return <LandingPage />;

  // Не вошёл — главная страница (лендинг)
  if (!user) return <LandingPage />;

  // Вошёл — редирект в личный кабинет по роли
  if (userRole === 'employee') {
    return <Navigate to="/employee-dashboard" replace />;
  }
  return <Navigate to="/dashboard" replace />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <TechnicianAssignmentNotifications />
          <ChiefApprovalNotifications />
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/auth" element={<Auth />} />
            
            <Route element={<ProtectedRoute />}>
              <Route path="/employee-dashboard" element={<EmployeeDashboard />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/dashboard/equipment" element={<EquipmentPage />} />
              <Route path="/dashboard/requests" element={<RequestsPage />} />
              <Route path="/dashboard/team" element={<TeamPage />} />
              <Route path="/dashboard/settings" element={<SettingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;