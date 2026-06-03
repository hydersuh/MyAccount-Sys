import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import FinancialYears from "./pages/FinancialYears";
import GroupHierarchy from "./pages/GroupHierarchy";
import Ledgers from "./pages/Ledgers";
import VoucherEntry from "./pages/VoucherEntry";
import VoucherTypes from "./pages/VoucherTypes";
import Transactions from "./pages/Transactions";
import TrialBalance from "./pages/TrialBalance";
import CompanySettings from "./pages/CompanySettings";

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        Loading...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  return children;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="financial-years" element={<FinancialYears />} />
        <Route path="group-hierarchy" element={<GroupHierarchy />} />
        <Route path="ledgers" element={<Ledgers />} />
        <Route path="voucher-entry" element={<VoucherEntry />} />
        <Route path="voucher-types" element={<VoucherTypes />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="trial-balance" element={<TrialBalance />} />
        <Route path="company-settings" element={<CompanySettings />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <Toaster position="top-right" />
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}

export default App;
