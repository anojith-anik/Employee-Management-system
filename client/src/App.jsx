import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Attendance from "./pages/Attendance";
import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import Layout from "./pages/Layout";
import Leave from "./pages/Leave";
import LoginLanding from "./pages/LoginLanding";
import LoginForm from "./components/LoginForm";
import Payslips from "./pages/Payslips";
import PrintPayslip from "./pages/PrintPayslip";
import Settings from "./pages/Settings";
import { canManageHR, HRProvider } from "./store/HRStore";
import ShiftRoster from "./pages/ShiftRoster";
import AuditLogs from "./pages/AuditLogs";
import Onboarding from "./pages/Onboarding";

const AuthenticatedLayout = () => (
  sessionStorage.getItem("emsUser") && sessionStorage.getItem("emsToken")
    ? <Layout />
    : <Navigate to="/login" replace />
);

const HRManagerRoute = ({ children, auditLogsOnly = false }) => {
  const savedUser = sessionStorage.getItem("emsUser");
  const role = savedUser ? JSON.parse(savedUser).role : "EMPLOYEE";
  const enabled = localStorage.getItem("myems-show-audit-logs") !== "false";
  return canManageHR(role) && (!auditLogsOnly || enabled) ? children : <Navigate to="/dashboard" replace />;
};

const App = () => {
  return (
    <HRProvider>
      <Toaster />
      <Routes>
        <Route path="/" element={<LoginLanding />} />
        <Route path="/login" element={<LoginLanding />} />
       
       
        <Route path="/login/admin" element={<LoginForm />} />
        <Route path="/login/employee" element={<LoginForm />} />
       
        <Route element={<AuthenticatedLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/employees" element={<Employees />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/leave" element={<Leave />} />
        <Route path="/leave-management" element={<Leave />} />
        <Route path="/payslips" element={<Payslips />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/shifts" element={<ShiftRoster />} />
        <Route path="/shift-roster" element={<ShiftRoster />} />
        <Route path="/audit-logs" element={<HRManagerRoute auditLogsOnly><AuditLogs /></HRManagerRoute>} />
        <Route path="/onboarding" element={<HRManagerRoute><Onboarding /></HRManagerRoute>} />
        <Route path="/print/payslips/:id" element={<PrintPayslip />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </HRProvider>
  );
};

export default App;
