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
import LedgerStatement from "./pages/LedgerStatement";
import AuditLog from "./pages/AuditLog";
import IFRSDashboard from "./components/IFRSReports/IFRSDashboard";
import ProfitLoss from "./components/ProfitLoss";
import BalanceSheet from "./components/IFRSReports/BalanceSheet";
import CashFlow from "./components/IFRSReports/CashFlow";
import ChangesInEquity from "./components/IFRSReports/ChangesInEquity";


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
        <Route path="ledger-statement" element={<LedgerStatement />} />
        <Route path="audit-log" element={<AuditLog />} />
        <Route path="ifrs-reports" element={<IFRSDashboard />} />
        <Route path="ifrs/profit-loss" element={<ProfitLoss />} />
        <Route path="balance-sheet" element={<BalanceSheet />} />
        <Route path="cash-flow" element={<CashFlow />} />
        <Route path="changes-equity" element={<ChangesInEquity />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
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
