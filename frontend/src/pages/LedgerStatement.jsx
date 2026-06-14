import React, { useState, useEffect } from "react";
import api from "../api/client";
import { format } from "date-fns";
import toast from "react-hot-toast";
import {
  DocumentArrowDownIcon,
  PrinterIcon,
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowPathIcon,
  BanknotesIcon,
} from "@heroicons/react/24/outline";

function LedgerStatement() {
  const [ledgers, setLedgers] = useState([]);
  const [selectedLedger, setSelectedLedger] = useState("");
  const [financialYears, setFinancialYears] = useState([]);
  const [selectedFY, setSelectedFY] = useState("");
  const [dateRange, setDateRange] = useState({ startDate: "", endDate: "" });
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    total: 0,
    pages: 0,
  });
  const [showFilters, setShowFilters] = useState(true);

  useEffect(() => {
    fetchLedgers();
    fetchFinancialYears();
  }, []);

  useEffect(() => {
    if (selectedLedger) {
      fetchLedgerStatement();
    }
  }, [
    selectedLedger,
    selectedFY,
    dateRange.startDate,
    dateRange.endDate,
    pagination.page,
  ]);

  const fetchLedgers = async () => {
    try {
      const response = await api.get("/ledgers");
      setLedgers(response.data);
    } catch (error) {
      console.error("Error fetching ledgers:", error);
      toast.error("Failed to load ledgers");
    }
  };

  const fetchFinancialYears = async () => {
    try {
      const response = await api.get("/reports/financial-years-list");
      setFinancialYears(response.data);
    } catch (error) {
      console.error("Error fetching financial years:", error);
    }
  };

  const fetchLedgerStatement = async () => {
    if (!selectedLedger) return;

    setLoading(true);
    try {
      const params = new URLSearchParams({
        ledgerId: selectedLedger,
        page: pagination.page,
        limit: pagination.limit,
      });

      if (selectedFY) {
        params.append("fyid", selectedFY);
      }
      if (dateRange.startDate) {
        params.append("startDate", dateRange.startDate);
      }
      if (dateRange.endDate) {
        params.append("endDate", dateRange.endDate);
      }

      const response = await api.get(`/reports/ledger-statement?${params}`);
      setStatement(response.data);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error("Error fetching ledger statement:", error);
      toast.error("Failed to load ledger statement");
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const params = new URLSearchParams({ ledgerId: selectedLedger });
      if (selectedFY) params.append("fyid", selectedFY);
      if (dateRange.startDate) params.append("startDate", dateRange.startDate);
      if (dateRange.endDate) params.append("endDate", dateRange.endDate);

      const response = await api.get(
        `/reports/export/ledger-statement?${params}`,
        {
          responseType: "blob",
        },
      );

      const blob = new Blob([response.data], { type: "text/csv" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      const ledgerName =
        ledgers.find((l) => l.LedgerID == selectedLedger)?.LedgerName ||
        "ledger";
      link.download = `${ledgerName.replace(/[^a-z0-9]/gi, "_").toLowerCase()}_statement_${Date.now()}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
      toast.success("Report exported successfully");
    } catch (error) {
      console.error("Error exporting:", error);
      toast.error("Failed to export report");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleLedgerChange = (e) => {
    setSelectedLedger(e.target.value);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const resetFilters = () => {
    setSelectedFY("");
    setDateRange({ startDate: "", endDate: "" });
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const getLedgerName = () => {
    const ledger = ledgers.find((l) => l.LedgerID == selectedLedger);
    return ledger ? `${ledger.LedgerName} (${ledger.LedgerCode})` : "";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <ArrowPathIcon className="h-8 w-8 animate-spin text-indigo-600 mx-auto mb-4" />
          <p className="text-gray-500">Loading ledger statement...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center">
            <BanknotesIcon className="h-6 w-6 mr-2 text-indigo-600" />
            Ledger Statement
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Detailed transaction history with running balance
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3 print:hidden">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
          >
            <MagnifyingGlassIcon className="h-4 w-4 mr-2" />
            {showFilters ? "Hide Filters" : "Show Filters"}
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700"
          >
            <DocumentArrowDownIcon className="h-4 w-4 mr-2" />
            Export CSV
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
          >
            <PrinterIcon className="h-4 w-4 mr-2" />
            Print
          </button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="bg-white shadow rounded-lg p-4 print:hidden">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Select Ledger *
              </label>
              <select
                value={selectedLedger}
                onChange={handleLedgerChange}
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">-- Select Ledger --</option>
                {ledgers.map((ledger) => (
                  <option key={ledger.LedgerID} value={ledger.LedgerID}>
                    {ledger.LedgerName} ({ledger.LedgerCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Financial Year
              </label>
              <select
                value={selectedFY}
                onChange={(e) => {
                  setSelectedFY(e.target.value);
                  setDateRange({ startDate: "", endDate: "" });
                }}
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">-- All Periods --</option>
                {financialYears.map((fy) => (
                  <option key={fy.FYID} value={fy.FYID}>
                    {fy.FYName} {fy.IsActive ? "(Active)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={dateRange.startDate}
                onChange={(e) => {
                  setDateRange({ ...dateRange, startDate: e.target.value });
                  setSelectedFY("");
                }}
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={dateRange.endDate}
                onChange={(e) => {
                  setDateRange({ ...dateRange, endDate: e.target.value });
                  setSelectedFY("");
                }}
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              onClick={resetFilters}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-50"
            >
              Reset Filters
            </button>
          </div>
        </div>
      )}

      {/* Ledger Statement Content */}
      {statement && selectedLedger && (
        <>
          {/* Header for Print */}
          <div className="text-center border-b pb-4 print:block hidden">
            <h2 className="text-xl font-bold">Ledger Statement</h2>
            <p className="text-gray-600">{getLedgerName()}</p>
            <p className="text-sm text-gray-500">
              {statement.period.startDate && statement.period.endDate
                ? `Period: ${format(new Date(statement.period.startDate), "dd/MM/yyyy")} - ${format(new Date(statement.period.endDate), "dd/MM/yyyy")}`
                : statement.period.fyid
                  ? `Financial Year: ${financialYears.find((fy) => fy.FYID == statement.period.fyid)?.FYName}`
                  : "All Periods"}
            </p>
          </div>

          {/* Account Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:hidden">
            <div className="bg-white shadow rounded-lg p-4 border-l-4 border-blue-500">
              <p className="text-sm text-gray-500">Opening Balance</p>
              <p className="text-2xl font-bold">
                {statement.openingBalance.dr > 0 &&
                  `${statement.openingBalance.dr.toLocaleString()} Dr`}
                {statement.openingBalance.cr > 0 &&
                  `${statement.openingBalance.cr.toLocaleString()} Cr`}
                {statement.openingBalance.dr === 0 &&
                  statement.openingBalance.cr === 0 &&
                  "0"}
              </p>
            </div>
            <div className="bg-white shadow rounded-lg p-4 border-l-4 border-green-500">
              <p className="text-sm text-gray-500">Period Totals</p>
              <p className="text-sm">
                <span className="text-green-600">
                  Debit: {statement.totals.debit.toLocaleString()}
                </span>
                <span className="text-red-600 ml-4">
                  Credit: {statement.totals.credit.toLocaleString()}
                </span>
              </p>
            </div>
            <div className="bg-white shadow rounded-lg p-4 border-l-4 border-indigo-500">
              <p className="text-sm text-gray-500">Closing Balance</p>
              <p className="text-2xl font-bold text-indigo-600">
                {statement.closingBalance.dr > 0 &&
                  `${statement.closingBalance.dr.toLocaleString()} Dr`}
                {statement.closingBalance.cr > 0 &&
                  `${statement.closingBalance.cr.toLocaleString()} Cr`}
                {statement.closingBalance.dr === 0 &&
                  statement.closingBalance.cr === 0 &&
                  "0"}
              </p>
            </div>
          </div>

          {/* Summary for Print */}
          <div className="hidden print:block mb-4">
            <table className="w-full border-collapse">
              <tbody>
                <tr>
                  <td className="font-bold">Opening Balance:</td>
                  <td>
                    {statement.openingBalance.dr > 0
                      ? `${statement.openingBalance.dr.toLocaleString()} Dr`
                      : statement.openingBalance.cr > 0
                        ? `${statement.openingBalance.cr.toLocaleString()} Cr`
                        : "0"}
                  </td>
                </tr>
                <tr>
                  <td className="font-bold">Period Debit:</td>
                  <td>{statement.totals.debit.toLocaleString()}</td>
                </tr>
                <tr>
                  <td className="font-bold">Period Credit:</td>
                  <td>{statement.totals.credit.toLocaleString()}</td>
                </tr>
                <tr>
                  <td className="font-bold">Closing Balance:</td>
                  <td className="text-indigo-600">
                    {statement.closingBalance.dr > 0
                      ? `${statement.closingBalance.dr.toLocaleString()} Dr`
                      : statement.closingBalance.cr > 0
                        ? `${statement.closingBalance.cr.toLocaleString()} Cr`
                        : "0"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Transactions Table */}
          <div className="bg-white shadow rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Voucher No
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Narration / Description
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Debit
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Credit
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {/* Opening Balance Row */}
                  <tr className="bg-gray-50 font-medium">
                    <td
                      className="px-4 py-2 whitespace-nowrap text-sm"
                      colSpan="3"
                    >
                      Opening Balance
                    </td>
                    <td className="px-4 py-2 text-sm"></td>
                    <td className="px-4 py-2 text-right text-sm text-green-600">
                      {statement.openingBalance.dr > 0 &&
                        statement.openingBalance.dr.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right text-sm text-red-600">
                      {statement.openingBalance.cr > 0 &&
                        statement.openingBalance.cr.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right text-sm font-bold">
                      {statement.openingBalance.dr > 0 &&
                        `${statement.openingBalance.dr.toLocaleString()} Dr`}
                      {statement.openingBalance.cr > 0 &&
                        `${statement.openingBalance.cr.toLocaleString()} Cr`}
                    </td>
                  </tr>

                  {/* Transaction Rows */}
                  {statement.transactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan="7"
                        className="px-4 py-8 text-center text-gray-500"
                      >
                        No transactions found for the selected period
                      </td>
                    </tr>
                  ) : (
                    statement.transactions.map((trans, idx) => (
                      <tr key={trans.DetailID} className="hover:bg-gray-50">
                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                          {format(new Date(trans.EntryDate), "dd/MM/yyyy")}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-sm font-mono text-gray-600">
                          {trans.VoucherNo}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500">
                          {trans.VoucherType}
                        </td>
                        <td className="px-4 py-2 text-sm text-gray-600 max-w-md truncate">
                          {trans.Narration}
                          {trans.LineDescription && (
                            <span className="text-gray-400 text-xs ml-1">
                              ({trans.LineDescription})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-right text-sm text-green-600">
                          {trans.Debit > 0 ? trans.Debit.toLocaleString() : "-"}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-right text-sm text-red-600">
                          {trans.Credit > 0
                            ? trans.Credit.toLocaleString()
                            : "-"}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-right text-sm font-medium">
                          {trans.RunningBalanceDr > 0 &&
                            `${trans.RunningBalanceDr.toLocaleString()} Dr`}
                          {trans.RunningBalanceCr > 0 &&
                            `${trans.RunningBalanceCr.toLocaleString()} Cr`}
                        </td>
                      </tr>
                    ))
                  )}

                  {/* Totals Row */}
                  {statement.transactions.length > 0 && (
                    <tr className="bg-gray-100 font-semibold">
                      <td colSpan="4" className="px-4 py-2 text-right text-sm">
                        Period Totals:
                      </td>
                      <td className="px-4 py-2 text-right text-sm text-green-700">
                        {statement.totals.debit.toLocaleString()}
                      </td>
                      <td className="px-4 py-2 text-right text-sm text-red-700">
                        {statement.totals.credit.toLocaleString()}
                      </td>
                      <td className="px-4 py-2 text-right text-sm"></td>
                    </tr>
                  )}

                  {/* Closing Balance Row */}
                  <tr className="bg-indigo-50 font-bold">
                    <td colSpan="4" className="px-4 py-2 text-right text-sm">
                      Closing Balance:
                    </td>
                    <td className="px-4 py-2 text-right text-sm text-green-700">
                      {statement.closingBalance.dr > 0 &&
                        statement.closingBalance.dr.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right text-sm text-red-700">
                      {statement.closingBalance.cr > 0 &&
                        statement.closingBalance.cr.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right text-sm text-indigo-700">
                      {statement.closingBalance.dr > 0 &&
                        `${statement.closingBalance.dr.toLocaleString()} Dr`}
                      {statement.closingBalance.cr > 0 &&
                        `${statement.closingBalance.cr.toLocaleString()} Cr`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between print:hidden">
                <div className="text-sm text-gray-700">
                  Showing page {pagination.page} of {pagination.pages} (
                  {pagination.total} transactions)
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() =>
                      setPagination((prev) => ({
                        ...prev,
                        page: prev.page - 1,
                      }))
                    }
                    disabled={pagination.page === 1}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    <ChevronLeftIcon className="h-4 w-4 inline" /> Previous
                  </button>
                  <button
                    onClick={() =>
                      setPagination((prev) => ({
                        ...prev,
                        page: prev.page + 1,
                      }))
                    }
                    disabled={pagination.page === pagination.pages}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Next <ChevronRightIcon className="h-4 w-4 inline" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer for Print */}
          <div className="hidden print:block text-center text-sm text-gray-500 mt-4">
            <p>Generated on {format(new Date(), "dd/MM/yyyy HH:mm:ss")}</p>
          </div>
        </>
      )}
    </div>
  );
}

export default LedgerStatement;
