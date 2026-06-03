import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { format } from "date-fns";
import toast from "react-hot-toast";
import {
  EyeIcon,
  PencilIcon,
  TrashIcon,
  DocumentArrowDownIcon,
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FunnelIcon,
  XMarkIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  PlusIcon,
  PrinterIcon, // Add this import
} from "@heroicons/react/24/outline";

function Transactions() {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 });
  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    voucherTypeId: "",
    search: "",
  });
  const [voucherTypes, setVoucherTypes] = useState([]);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedForDelete, setSelectedForDelete] = useState(null);
  const [bulkDeleteMode, setBulkDeleteMode] = useState(false);
  const [selectedEntries, setSelectedEntries] = useState([]);
  const [cancelReason, setCancelReason] = useState("");
  const [summary, setSummary] = useState(null);
  const [isPrinting, setIsPrinting] = useState(false);

  const handleAddNew = () => {
    navigate("/voucher-entry");
  };

  useEffect(() => {
    fetchVoucherTypes();
    fetchSummary();
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [pagination.page, filters]);

  const fetchVoucherTypes = async () => {
    try {
      const response = await api.get("/transactions/voucher-types");
      setVoucherTypes(response.data);
    } catch (error) {
      console.error("Error fetching voucher types:", error);
    }
  };

  const fetchSummary = async () => {
    try {
      const response = await api.get("/transactions/summary", {
        params: {
          startDate: filters.startDate,
          endDate: filters.endDate,
          voucherTypeId: filters.voucherTypeId,
        },
      });
      setSummary(response.data);
    } catch (error) {
      console.error("Error fetching summary:", error);
    }
  };

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page,
        limit: 20,
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.voucherTypeId && { voucherTypeId: filters.voucherTypeId }),
        ...(filters.search && { search: filters.search }),
      });
      const response = await api.get(`/transactions/entries?${params}`);
      setTransactions(response.data.entries);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      toast.error("Failed to fetch transactions");
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = (transaction) => {
    setSelectedTransaction(transaction);
    setShowModal(true);
  };

  // NEW: Print function for transaction details
  const handlePrint = (transaction) => {
    setIsPrinting(true);

    // Create a new window for printing
    const printWindow = window.open("", "_blank", "width=800,height=600");

    // Get the current date and time for the print report
    const printDate = format(new Date(), "dd/MM/yyyy HH:mm:ss");
    const companyName = "Your Company Name"; // Replace with your company name from settings
    const companyAddress = "Your Company Address"; // Replace with your company address

    // Calculate totals
    const totalDebit =
      transaction.details?.reduce(
        (sum, detail) => sum + (detail.Debit || 0),
        0,
      ) ||
      transaction.TotDr ||
      0;
    const totalCredit =
      transaction.details?.reduce(
        (sum, detail) => sum + (detail.Credit || 0),
        0,
      ) ||
      transaction.TotCr ||
      0;

    // Generate HTML content for printing
    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Transaction Details - ${transaction.VoucherNo}</title>
        <meta charset="utf-8">
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            padding: 40px;
            color: #333;
            line-height: 1.6;
          }
          .print-container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid #333;
          }
          .header h1 {
            font-size: 24px;
            margin-bottom: 5px;
            color: #1a56db;
          }
          .header h3 {
            font-size: 18px;
            margin-bottom: 5px;
            color: #555;
          }
          .header p {
            font-size: 12px;
            color: #777;
          }
          .voucher-title {
            text-align: center;
            margin: 20px 0;
            padding: 10px;
            background: #f3f4f6;
            border-radius: 5px;
          }
          .voucher-title h2 {
            font-size: 20px;
            color: #1f2937;
          }
          .info-section {
            margin-bottom: 20px;
            padding: 15px;
            background: #f9fafb;
            border-radius: 5px;
          }
          .info-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 15px;
          }
          .info-item {
            display: flex;
            flex-direction: column;
          }
          .info-label {
            font-size: 12px;
            font-weight: 600;
            color: #6b7280;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .info-value {
            font-size: 14px;
            font-weight: 500;
            color: #111827;
            margin-top: 4px;
          }
          .narration-box {
            margin-top: 15px;
            padding: 10px;
            background: #fff;
            border-left: 3px solid #1a56db;
          }
          .narration-box p {
            margin: 0;
            font-size: 13px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
          }
          th, td {
            border: 1px solid #ddd;
            padding: 12px;
            text-align: left;
          }
          th {
            background-color: #f3f4f6;
            font-weight: 600;
            font-size: 13px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          td {
            font-size: 13px;
          }
          .text-right {
            text-align: right;
          }
          .debit-amount {
            color: #059669;
            font-weight: 500;
          }
          .credit-amount {
            color: #dc2626;
            font-weight: 500;
          }
          .total-row {
            background-color: #f3f4f6;
            font-weight: bold;
          }
          .total-row td {
            font-weight: 600;
          }
          .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            text-align: center;
            font-size: 11px;
            color: #6b7280;
          }
          .status-badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 12px;
            font-size: 12px;
            font-weight: 500;
          }
          .status-approved {
            background: #d1fae5;
            color: #065f46;
          }
          .status-pending {
            background: #fed7aa;
            color: #92400e;
          }
          .status-cancelled {
            background: #fee2e2;
            color: #991b1b;
          }
          @media print {
            body {
              padding: 20px;
            }
            button {
              display: none;
            }
            .no-print {
              display: none;
            }
          }
        </style>
      </head>
      <body>
        <div class="print-container">
          <div class="header">
            <h1>${companyName}</h1>
            <h3>Journal Voucher / Transaction Details</h3>
            <p>${companyAddress}</p>
            <p>Print Date: ${printDate}</p>
          </div>
          
          <div class="voucher-title">
            <h2>Voucher Details</h2>
          </div>
          
          <div class="info-section">
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">Voucher Number</span>
                <span class="info-value">${transaction.VoucherNo || "-"}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Voucher Type</span>
                <span class="info-value">${transaction.VoucherName || transaction.VoucherCode || "-"}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Date</span>
                <span class="info-value">${format(new Date(transaction.EntryDate), "dd MMMM yyyy")}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Financial Year</span>
                <span class="info-value">${transaction.FYName || "-"}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Status</span>
                <span class="info-value">
                  <span class="status-badge ${
                    transaction.IsCancelled
                      ? "status-cancelled"
                      : transaction.ApprovedBy
                        ? "status-approved"
                        : "status-pending"
                  }">
                    ${
                      transaction.IsCancelled
                        ? "CANCELLED"
                        : transaction.ApprovedBy
                          ? "APPROVED"
                          : "PENDING"
                    }
                  </span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">Entry ID</span>
                <span class="info-value">${transaction.EntryID}</span>
              </div>
            </div>
            
            ${
              transaction.Narration
                ? `
            <div class="narration-box">
              <strong>Narration / Description:</strong>
              <p>${transaction.Narration}</p>
            </div>
            `
                : ""
            }
            
            ${
              transaction.CancelReason
                ? `
            <div class="narration-box" style="border-left-color: #dc2626;">
              <strong>Cancellation Reason:</strong>
              <p style="color: #dc2626;">${transaction.CancelReason}</p>
            </div>
            `
                : ""
            }
          </div>
          
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Account Name</th>
                <th>Account Code</th>
                <th class="text-right">Debit ($)</th>
                <th class="text-right">Credit ($)</th>
                <th>Description</th>
               </tr>
            </thead>
            <tbody>
              ${
                transaction.details
                  ?.map(
                    (detail, index) => `
                <tr>
                  <td>${index + 1}</td>
                  <td>${detail.LedgerName || detail.AccName || "-"}</td>
                  <td>${detail.LedgerCode || detail.AccCode || "-"}</td>
                  <td class="text-right ${detail.Debit ? "debit-amount" : ""}">${detail.Debit ? detail.Debit.toLocaleString() : "-"}</td>
                  <td class="text-right ${detail.Credit ? "credit-amount" : ""}">${detail.Credit ? detail.Credit.toLocaleString() : "-"}</td>
                  <td>${detail.Description || "-"}</td>
                </tr>
              `,
                  )
                  .join("") ||
                `
                <tr>
                  <td colspan="6" style="text-align: center;">No details available</td>
                </tr>
              `
              }
              <tr class="total-row">
                <td colspan="3"><strong>Totals</strong></td>
                <td class="text-right"><strong>${totalDebit.toLocaleString()}</strong></td>
                <td class="text-right"><strong>${totalCredit.toLocaleString()}</strong></td>
                <td></td>
              </tr>
            </tbody>
          </table>
          
          <div class="footer">
            <p>This is a computer generated document and does not require a signature.</p>
            <p>Generated by: ${transaction.CreatedByName || "System"} on ${format(new Date(transaction.CreatedAt), "dd/MM/yyyy HH:mm:ss")}</p>
            ${transaction.ApprovedBy ? `<p>Approved by: ${transaction.ApprovedByName || "Unknown"} on ${format(new Date(transaction.ApprovedAt), "dd/MM/yyyy HH:mm:ss")}</p>` : ""}
            <p>&copy; ${new Date().getFullYear()} ${companyName}. All rights reserved.</p>
          </div>
          
          <div class="no-print" style="text-align: center; margin-top: 20px;">
            <button onclick="window.print();" style="padding: 10px 20px; margin: 10px; background: #1a56db; color: white; border: none; border-radius: 5px; cursor: pointer;">Print This Page</button>
            <button onclick="window.close();" style="padding: 10px 20px; margin: 10px; background: #6b7280; color: white; border: none; border-radius: 5px; cursor: pointer;">Close Window</button>
          </div>
        </div>
        <script>
          // Auto trigger print dialog after window loads
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();

    // Handle print finish
    printWindow.onafterprint = function () {
      setIsPrinting(false);
    };

    setIsPrinting(false);
  };

  const handleEdit = (transaction) => {
    navigate(`/voucher-entry?edit=${transaction.EntryID}`);
  };

  const handleDeleteClick = (transaction) => {
    setSelectedForDelete(transaction);
    setCancelReason("");
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!cancelReason.trim()) {
      toast.error("Please provide a cancellation reason");
      return;
    }

    try {
      await api.post(
        `/transactions/entries/${selectedForDelete.EntryID}/cancel`,
        {
          cancelReason,
          createReversal: true,
        },
      );
      toast.success("Transaction cancelled successfully");
      setShowDeleteModal(false);
      fetchTransactions();
      fetchSummary();
    } catch (error) {
      toast.error(
        error.response?.data?.error || "Failed to cancel transaction",
      );
    }
  };

  const handleBulkDelete = async () => {
    if (selectedEntries.length === 0) {
      toast.error("Please select entries to cancel");
      return;
    }
    if (!cancelReason.trim()) {
      toast.error("Please provide a cancellation reason");
      return;
    }

    try {
      await api.post("/transactions/entries/bulk-delete", {
        entryIds: selectedEntries,
        cancelReason,
      });
      toast.success(
        `${selectedEntries.length} transactions cancelled successfully`,
      );
      setBulkDeleteMode(false);
      setSelectedEntries([]);
      setCancelReason("");
      fetchTransactions();
      fetchSummary();
    } catch (error) {
      toast.error(
        error.response?.data?.error || "Failed to cancel transactions",
      );
    }
  };

  const handleApprove = async (entryId) => {
    try {
      await api.post(`/transactions/entries/${entryId}/approve`);
      toast.success("Transaction approved successfully");
      fetchTransactions();
    } catch (error) {
      toast.error(
        error.response?.data?.error || "Failed to approve transaction",
      );
    }
  };

  const handleExport = async (exportFormat = "csv") => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: 10000,
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.voucherTypeId && { voucherTypeId: filters.voucherTypeId }),
        ...(filters.search && { search: filters.search }),
      });

      const response = await api.get(`/transactions/entries?${params}`);
      const entries = response.data.entries || [];

      if (entries.length === 0) {
        toast.error("No data to export");
        setLoading(false);
        return;
      }

      const headers = [
        "Entry ID",
        "Date",
        "Voucher No",
        "Voucher Type",
        "Narration",
        "Total Debit",
        "Total Credit",
        "Status",
        "Created By",
        "Created At",
        "Approved By",
        "Approved At",
      ];

      const csvRows = [headers.join(",")];

      for (const entry of entries) {
        const status = entry.IsCancelled
          ? "Cancelled"
          : entry.ApprovedBy
            ? "Approved"
            : "Pending";

        const row = [
          entry.EntryID,
          entry.EntryDate,
          `"${(entry.VoucherNo || "").replace(/"/g, '""')}"`,
          `"${(entry.VoucherName || "").replace(/"/g, '""')}"`,
          `"${(entry.Narration || "").replace(/"/g, '""')}"`,
          entry.TotDr || 0,
          entry.TotCr || 0,
          status,
          `"${(entry.CreatedByName || "").replace(/"/g, '""')}"`,
          entry.CreatedAt || "",
          `"${(entry.ApprovedByName || "").replace(/"/g, '""')}"`,
          entry.ApprovedAt || "",
        ];
        csvRows.push(row.join(","));
      }

      const csvContent = csvRows.join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const date = new Date().toISOString().split("T")[0];

      link.href = url;
      link.setAttribute("download", `transactions_${date}.${exportFormat}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(`Exported ${entries.length} transactions successfully`);
    } catch (error) {
      console.error("Error exporting:", error);
      toast.error(
        error.response?.data?.error || "Failed to export transactions",
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.pages) {
      setPagination({ ...pagination, page: newPage });
    }
  };

  const resetFilters = () => {
    setFilters({
      startDate: "",
      endDate: "",
      voucherTypeId: "",
      search: "",
    });
    setPagination({ ...pagination, page: 1 });
  };

  const toggleEntrySelection = (entryId) => {
    setSelectedEntries((prev) =>
      prev.includes(entryId)
        ? prev.filter((id) => id !== entryId)
        : [...prev, entryId],
    );
  };

  const selectAll = () => {
    if (selectedEntries.length === transactions.length) {
      setSelectedEntries([]);
    } else {
      setSelectedEntries(transactions.map((t) => t.EntryID));
    }
  };

  const getStatusBadge = (transaction) => {
    if (transaction.IsCancelled) {
      return (
        <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
          Cancelled
        </span>
      );
    }
    if (transaction.ApprovedBy) {
      return (
        <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
          Approved
        </span>
      );
    }
    return (
      <span className="px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800">
        Pending
      </span>
    );
  };

  if (loading && transactions.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <ArrowPathIcon className="h-8 w-8 animate-spin text-indigo-600 mx-auto mb-4" />
          <p className="text-gray-500">Loading transactions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header with Add Button */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Transactions</h1>
          <p className="mt-1 text-sm text-gray-500">
            View and manage all journal entries and vouchers
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={handleAddNew}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            New Transaction
          </button>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
          >
            <FunnelIcon className="h-4 w-4 mr-2" />
            Filters
          </button>
          <button
            onClick={() => handleExport("csv")}
            disabled={loading}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <DocumentArrowDownIcon className="h-4 w-4 mr-2" />
            {loading ? "Exporting..." : "Export CSV"}
          </button>
          {!bulkDeleteMode ? (
            <button
              onClick={() => setBulkDeleteMode(true)}
              className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700"
            >
              <TrashIcon className="h-4 w-4 mr-2" />
              Bulk Cancel
            </button>
          ) : (
            <div className="flex space-x-2">
              <button
                onClick={handleBulkDelete}
                className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700"
              >
                Confirm Cancel ({selectedEntries.length})
              </button>
              <button
                onClick={() => {
                  setBulkDeleteMode(false);
                  setSelectedEntries([]);
                  setCancelReason("");
                }}
                className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <DocumentArrowDownIcon className="h-6 w-6 text-gray-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Total Transactions
                    </dt>
                    <dd className="text-lg font-semibold text-gray-900">
                      {summary.totals?.totalTransactions?.toLocaleString() || 0}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <CheckCircleIcon className="h-6 w-6 text-green-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Total Debit
                    </dt>
                    <dd className="text-lg font-semibold text-green-600">
                      ${summary.totals?.grandTotalDebit?.toLocaleString() || 0}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <XCircleIcon className="h-6 w-6 text-red-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Total Credit
                    </dt>
                    <dd className="text-lg font-semibold text-red-600">
                      ${summary.totals?.grandTotalCredit?.toLocaleString() || 0}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <PlusIcon className="h-6 w-6 text-indigo-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Quick Action
                    </dt>
                    <dd>
                      <button
                        onClick={handleAddNew}
                        className="text-sm font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        + Create New →
                      </button>
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-white shadow rounded-lg p-4">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) =>
                  setFilters({ ...filters, startDate: e.target.value, page: 1 })
                }
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              />
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) =>
                  setFilters({ ...filters, endDate: e.target.value, page: 1 })
                }
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Voucher Type
              </label>
              <select
                value={filters.voucherTypeId}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    voucherTypeId: e.target.value,
                    page: 1,
                  })
                }
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">All Types</option>
                {voucherTypes.map((vt) => (
                  <option key={vt.VTypeID} value={vt.VTypeID}>
                    {vt.VoucherName} ({vt.VoucherCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Search
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) =>
                    setFilters({ ...filters, search: e.target.value, page: 1 })
                  }
                  placeholder="Voucher No or Narration..."
                  className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm pl-10"
                />
                <MagnifyingGlassIcon className="h-5 w-5 text-gray-400 absolute left-3 top-2" />
              </div>
            </div>
            <div>
              <button
                onClick={resetFilters}
                className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                <XMarkIcon className="h-4 w-4 mr-1" />
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {transactions.length === 0 && !loading && (
        <div className="bg-white shadow rounded-lg p-12 text-center">
          <div className="mx-auto h-24 w-24 text-gray-400">
            <DocumentArrowDownIcon className="h-24 w-24" />
          </div>
          <h3 className="mt-2 text-lg font-medium text-gray-900">
            No transactions yet
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Get started by creating your first transaction.
          </p>
          <div className="mt-6">
            <button
              onClick={handleAddNew}
              className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              <PlusIcon className="h-4 w-4 mr-2" />
              New Transaction
            </button>
          </div>
        </div>
      )}

      {/* Transactions Table */}
      {transactions.length > 0 && (
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {bulkDeleteMode && (
                    <th className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={
                          selectedEntries.length === transactions.length &&
                          transactions.length > 0
                        }
                        onChange={selectAll}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </th>
                  )}
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Voucher No
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Narration
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Debit
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Credit
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {transactions.map((transaction) => (
                  <tr key={transaction.EntryID} className="hover:bg-gray-50">
                    {bulkDeleteMode && (
                      <td className="px-4 py-4 text-center">
                        {!transaction.IsCancelled && (
                          <input
                            type="checkbox"
                            checked={selectedEntries.includes(
                              transaction.EntryID,
                            )}
                            onChange={() =>
                              toggleEntrySelection(transaction.EntryID)
                            }
                            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                          />
                        )}
                      </td>
                    )}
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {format(new Date(transaction.EntryDate), "dd/MM/yyyy")}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {transaction.VoucherNo}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <span className="px-2 py-1 text-xs rounded-full bg-gray-100">
                        {transaction.VoucherName}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 max-w-md truncate">
                      {transaction.Narration}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 text-right">
                      ${transaction.TotDr?.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 text-right">
                      ${transaction.TotCr?.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      {getStatusBadge(transaction)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => handleViewDetails(transaction)}
                          className="text-indigo-600 hover:text-indigo-900"
                          title="View Details"
                        >
                          <EyeIcon className="h-4 w-4" />
                        </button>
                        {/* NEW: Print Button */}
                        <button
                          onClick={() => handlePrint(transaction)}
                          className="text-gray-600 hover:text-gray-900"
                          title="Print Transaction"
                          disabled={isPrinting}
                        >
                          <PrinterIcon className="h-4 w-4" />
                        </button>
                        {!transaction.IsCancelled &&
                          !transaction.ApprovedBy && (
                            <>
                              <button
                                onClick={() => handleEdit(transaction)}
                                className="text-blue-600 hover:text-blue-900"
                                title="Edit"
                              >
                                <PencilIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() =>
                                  handleApprove(transaction.EntryID)
                                }
                                className="text-green-600 hover:text-green-900"
                                title="Approve"
                              >
                                <CheckCircleIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteClick(transaction)}
                                className="text-red-600 hover:text-red-900"
                                title="Cancel"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Showing page {pagination.page} of {pagination.pages}
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  <ChevronLeftIcon className="h-4 w-4" />
                </button>
                {[...Array(Math.min(5, pagination.pages))].map((_, i) => {
                  let pageNum;
                  if (pagination.pages <= 5) {
                    pageNum = i + 1;
                  } else if (pagination.page <= 3) {
                    pageNum = i + 1;
                  } else if (pagination.page >= pagination.pages - 2) {
                    pageNum = pagination.pages - 4 + i;
                  } else {
                    pageNum = pagination.page - 2 + i;
                  }
                  return (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      className={`px-3 py-1 border rounded-md text-sm ${
                        pagination.page === pageNum
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.pages}
                  className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Transaction Details Modal with Print Button */}
      {showModal && selectedTransaction && (
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
              onClick={() => setShowModal(false)}
            ></div>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">
                    Transaction Details
                  </h3>
                  <div className="flex space-x-2">
                    {/* Print button in modal */}
                    <button
                      onClick={() => {
                        setShowModal(false);
                        handlePrint(selectedTransaction);
                      }}
                      className="text-gray-600 hover:text-gray-900"
                      title="Print Transaction"
                    >
                      <PrinterIcon className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => setShowModal(false)}
                      className="text-gray-400 hover:text-gray-500"
                    >
                      <XMarkIcon className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-4 pb-4 border-b">
                  <div>
                    <label className="block text-sm font-medium text-gray-500">
                      Voucher No
                    </label>
                    <p className="mt-1 text-sm font-medium text-gray-900">
                      {selectedTransaction.VoucherNo}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500">
                      Voucher Type
                    </label>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedTransaction.VoucherName}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500">
                      Date
                    </label>
                    <p className="mt-1 text-sm text-gray-900">
                      {format(
                        new Date(selectedTransaction.EntryDate),
                        "dd MMMM yyyy",
                      )}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500">
                      Financial Year
                    </label>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedTransaction.FYName}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-500">
                      Narration
                    </label>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedTransaction.Narration}
                    </p>
                  </div>
                  {selectedTransaction.CancelReason && (
                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-red-500">
                        Cancellation Reason
                      </label>
                      <p className="mt-1 text-sm text-red-600">
                        {selectedTransaction.CancelReason}
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-md font-medium text-gray-900 mb-3">
                    Entry Details
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                            Account
                          </th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                            Code
                          </th>
                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                            Debit
                          </th>
                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                            Credit
                          </th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                            Description
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {selectedTransaction.details?.map((detail, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-4 py-2 text-sm text-gray-900">
                              {detail.LedgerName}
                            </td>
                            <td className="px-4 py-2 text-sm font-mono text-gray-500">
                              {detail.LedgerCode}
                            </td>
                            <td className="px-4 py-2 text-sm text-green-600 text-right">
                              ${detail.Debit?.toLocaleString()}
                            </td>
                            <td className="px-4 py-2 text-sm text-red-600 text-right">
                              ${detail.Credit?.toLocaleString()}
                            </td>
                            <td className="px-4 py-2 text-sm text-gray-500">
                              {detail.Description || "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-50">
                        <tr>
                          <td
                            colSpan="2"
                            className="px-4 py-2 text-sm font-bold text-gray-900"
                          >
                            Totals
                          </td>
                          <td className="px-4 py-2 text-sm font-bold text-green-700 text-right">
                            ${selectedTransaction.TotDr?.toLocaleString()}
                          </td>
                          <td className="px-4 py-2 text-sm font-bold text-red-700 text-right">
                            ${selectedTransaction.TotCr?.toLocaleString()}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t text-xs text-gray-500">
                  <p>
                    Created by: {selectedTransaction.CreatedByName} on{" "}
                    {format(
                      new Date(selectedTransaction.CreatedAt),
                      "dd/MM/yyyy HH:mm",
                    )}
                  </p>
                  {selectedTransaction.ApprovedBy && (
                    <p>
                      Approved by: {selectedTransaction.ApprovedByName} on{" "}
                      {format(
                        new Date(selectedTransaction.ApprovedAt),
                        "dd/MM/yyyy HH:mm",
                      )}
                    </p>
                  )}
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={() => setShowModal(false)}
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {showDeleteModal && selectedForDelete && (
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
              onClick={() => setShowDeleteModal(false)}
            ></div>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-red-100 sm:mx-0 sm:h-10 sm:w-10">
                    <TrashIcon className="h-6 w-6 text-red-600" />
                  </div>
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                    <h3 className="text-lg font-medium text-gray-900">
                      Cancel Transaction
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500">
                        Are you sure you want to cancel voucher{" "}
                        <strong>{selectedForDelete.VoucherNo}</strong>? This
                        will create a reversal entry.
                      </p>
                      <div className="mt-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Cancellation Reason *
                        </label>
                        <textarea
                          rows="3"
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500 sm:text-sm"
                          placeholder="Please provide a reason for cancellation..."
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={handleDelete}
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-red-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Cancel Transaction
                </button>
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setCancelReason("");
                  }}
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Transactions;
