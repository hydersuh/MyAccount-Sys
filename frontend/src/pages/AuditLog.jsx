import React, { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import { format } from "date-fns";
import toast from "react-hot-toast";
import {
  MagnifyingGlassIcon,
  ArrowPathIcon,
  DocumentArrowDownIcon,
  TrashIcon,
  EyeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FunnelIcon,
  XMarkIcon,
  UserIcon,
  TableCellsIcon,
  ClockIcon,
  ServerIcon,
} from "@heroicons/react/24/outline";

function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    pages: 0,
    limit: 50,
  });
  const [stats, setStats] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [filters, setFilters] = useState({
    tableName: "",
    userId: "",
    action: "",
    startDate: "",
    endDate: "",
  });

  // Available filter options
  const [tableNames, setTableNames] = useState([]);
  const [users, setUsers] = useState([]);
  const [actions, setActions] = useState([]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get("/audit-log/stats");
      setStats(response.data);

      // Extract unique values for filters
      setTableNames(
        response.data.tables.map((t) => t.TableName).filter(Boolean),
      );
      setActions(response.data.actions.map((a) => a.Action));
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await api.get("/users");
      setUsers(response.data);
    } catch (error) {
      console.error("Error fetching users:", error);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page,
        limit: pagination.limit,
      });

      if (filters.tableName) params.append("tableName", filters.tableName);
      if (filters.userId) params.append("userId", filters.userId);
      if (filters.action) params.append("action", filters.action);
      if (filters.startDate) params.append("startDate", filters.startDate);
      if (filters.endDate) params.append("endDate", filters.endDate);

      const response = await api.get(`/audit-log?${params}`);
      setLogs(response.data.logs);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      toast.error("Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, filters]);

  useEffect(() => {
    fetchLogs();
    fetchStats();
    fetchUsers();
  }, [fetchLogs, fetchStats, fetchUsers]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const clearFilters = () => {
    setFilters({
      tableName: "",
      userId: "",
      action: "",
      startDate: "",
      endDate: "",
    });
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleExport = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.tableName) params.append("tableName", filters.tableName);
      if (filters.startDate) params.append("startDate", filters.startDate);
      if (filters.endDate) params.append("endDate", filters.endDate);

      const response = await api.get(`/audit-log/export/csv?${params}`, {
        responseType: "blob",
      });

      const blob = new Blob([response.data], { type: "text/csv" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `audit-log-${format(new Date(), "yyyy-MM-dd")}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);

      toast.success("Audit log exported successfully");
    } catch (error) {
      console.error("Error exporting:", error);
      toast.error("Failed to export audit log");
    }
  };

  const handleClearOldLogs = async () => {
    if (
      !window.confirm(
        "Are you sure you want to clear audit logs older than 90 days? This action cannot be undone.",
      )
    ) {
      return;
    }

    try {
      await api.delete("/audit-log/clear?daysToKeep=90");
      toast.success("Old audit logs cleared successfully");
      fetchLogs();
      fetchStats();
    } catch (error) {
      console.error("Error clearing logs:", error);
      toast.error("Failed to clear audit logs");
    }
  };

  const viewDetails = (log) => {
    setSelectedLog(log);
    setShowDetailsModal(true);
  };

  const getActionColor = (action) => {
    switch (action) {
      case "INSERT":
        return "bg-green-100 text-green-800";
      case "UPDATE":
        return "bg-blue-100 text-blue-800";
      case "DELETE":
        return "bg-red-100 text-red-800";
      case "LOGIN":
        return "bg-purple-100 text-purple-800";
      case "LOGOUT":
        return "bg-gray-100 text-gray-800";
      case "BACKUP":
        return "bg-yellow-100 text-yellow-800";
      case "RESTORE":
        return "bg-orange-100 text-orange-800";
      case "CANCEL":
        return "bg-pink-100 text-pink-800";
      case "CLEANUP":
        return "bg-indigo-100 text-indigo-800";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  const getChangeSummary = (oldValue, newValue) => {
    if (!oldValue && !newValue) return "No data";
    if (!oldValue && newValue) return "Created";
    if (oldValue && !newValue) return "Deleted";

    // Count changed fields
    const oldObj = typeof oldValue === "object" ? oldValue : {};
    const newObj = typeof newValue === "object" ? newValue : {};
    const changedFields = Object.keys(newObj).filter(
      (key) => JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key]),
    );

    if (changedFields.length === 0) return "No changes";
    if (changedFields.length > 3)
      return `${changedFields.length} fields changed`;
    return `Changed: ${changedFields.join(", ")}`;
  };

  const renderDiff = (oldValue, newValue) => {
    if (!oldValue && !newValue) return null;
    if (!oldValue && newValue) {
      return (
        <div className="bg-green-50 p-3 rounded-lg">
          <p className="text-sm font-medium text-green-800 mb-2">Created:</p>
          <pre className="text-xs text-green-700 whitespace-pre-wrap">
            {JSON.stringify(newValue, null, 2)}
          </pre>
        </div>
      );
    }
    if (oldValue && !newValue) {
      return (
        <div className="bg-red-50 p-3 rounded-lg">
          <p className="text-sm font-medium text-red-800 mb-2">Deleted:</p>
          <pre className="text-xs text-red-700 whitespace-pre-wrap">
            {JSON.stringify(oldValue, null, 2)}
          </pre>
        </div>
      );
    }

    // Show diff for updates
    const allKeys = new Set([
      ...Object.keys(oldValue || {}),
      ...Object.keys(newValue || {}),
    ]);
    const changes = [];

    for (const key of allKeys) {
      const oldVal = oldValue?.[key];
      const newVal = newValue?.[key];
      if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
        changes.push({ key, oldVal, newVal });
      }
    }

    if (changes.length === 0) return null;

    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-700">Changes:</p>
        {changes.map((change) => (
          <div key={change.key} className="bg-gray-50 p-2 rounded">
            <p className="text-sm font-medium text-gray-800">{change.key}</p>
            <div className="grid grid-cols-2 gap-2 mt-1 text-xs">
              <div className="text-red-600">
                <span className="font-medium">Old:</span>{" "}
                {JSON.stringify(change.oldVal)}
              </div>
              <div className="text-green-600">
                <span className="font-medium">New:</span>{" "}
                {JSON.stringify(change.newVal)}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Stats Cards Component
  const StatsCards = () => {
    if (!stats) return null;

    const statsCards = [
      {
        title: "Total Logs",
        value: stats.totalLogs?.count || 0,
        icon: ServerIcon,
        color: "bg-blue-500",
      },
      {
        title: "Actions",
        value: stats.actions?.length || 0,
        icon: TableCellsIcon,
        color: "bg-green-500",
      },
      {
        title: "Tables Tracked",
        value: stats.tables?.length || 0,
        icon: TableCellsIcon,
        color: "bg-purple-500",
      },
      {
        title: "Active Users",
        value: stats.userActivity?.length || 0,
        icon: UserIcon,
        color: "bg-orange-500",
      },
    ];

    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        {statsCards.map((stat) => (
          <div
            key={stat.title}
            className="bg-white overflow-hidden shadow rounded-lg"
          >
            <div className="p-5">
              <div className="flex items-center">
                <div className={`flex-shrink-0 rounded-md p-3 ${stat.color}`}>
                  <stat.icon
                    className="h-6 w-6 text-white"
                    aria-hidden="true"
                  />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      {stat.title}
                    </dt>
                    <dd className="text-lg font-semibold text-gray-900">
                      {stat.value.toLocaleString()}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="max-w-full mx-auto space-y-6">
      {/* Header */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Audit Log</h1>
          <p className="mt-1 text-sm text-gray-500">
            Track all system activities, changes, and user actions
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
          >
            <FunnelIcon className="h-4 w-4 mr-2" />
            Filters
            {Object.values(filters).some((v) => v) && (
              <span className="ml-2 px-1.5 py-0.5 text-xs bg-indigo-100 text-indigo-800 rounded-full">
                Active
              </span>
            )}
          </button>
          <button
            onClick={handleExport}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
          >
            <DocumentArrowDownIcon className="h-4 w-4 mr-2" />
            Export
          </button>
          <button
            onClick={handleClearOldLogs}
            className="inline-flex items-center px-3 py-2 border border-red-300 shadow-sm text-sm font-medium rounded-md text-red-700 bg-white hover:bg-red-50"
          >
            <TrashIcon className="h-4 w-4 mr-2" />
            Clear Old
          </button>
          <button
            onClick={() => {
              fetchLogs();
              fetchStats();
            }}
            className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
          >
            <ArrowPathIcon className="h-4 w-4 mr-2" />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <StatsCards />

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-white shadow rounded-lg p-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-medium text-gray-700">
              Filter Options
            </h3>
            <button
              onClick={() => setShowFilters(false)}
              className="text-gray-400 hover:text-gray-500"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Table Name
              </label>
              <select
                value={filters.tableName}
                onChange={(e) =>
                  handleFilterChange("tableName", e.target.value)
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">All Tables</option>
                {tableNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                User
              </label>
              <select
                value={filters.userId}
                onChange={(e) => handleFilterChange("userId", e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">All Users</option>
                {users.map((user) => (
                  <option key={user.UserID} value={user.UserID}>
                    {user.FullName} ({user.Username})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Action
              </label>
              <select
                value={filters.action}
                onChange={(e) => handleFilterChange("action", e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">All Actions</option>
                {actions.map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) =>
                  handleFilterChange("startDate", e.target.value)
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange("endDate", e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              onClick={clearFilters}
              className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Clear All Filters
            </button>
          </div>
        </div>
      )}

      {/* Audit Log Table */}
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Timestamp
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Action
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Table
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Record ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Changes
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-8">
                    <ArrowPathIcon className="h-6 w-6 animate-spin text-indigo-600 mx-auto" />
                    <p className="mt-2 text-gray-500">Loading audit logs...</p>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-8 text-gray-500">
                    No audit logs found
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.LogID} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex items-center">
                        <ClockIcon className="h-4 w-4 mr-1 text-gray-400" />
                        {format(new Date(log.Timestamp), "dd/MM/yyyy HH:mm:ss")}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {log.FullName || log.Username || "System"}
                      </div>
                      <div className="text-xs text-gray-500">
                        ID: {log.UserID || "System"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${getActionColor(log.Action)}`}
                      >
                        {log.Action}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {log.TableName || "-"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-500">
                      {log.RecordID || "-"}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 max-w-xs">
                      <span className="text-xs">
                        {getChangeSummary(log.OldValue, log.NewValue)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <button
                        onClick={() => viewDetails(log)}
                        className="text-indigo-600 hover:text-indigo-900"
                        title="View Details"
                      >
                        <EyeIcon className="h-5 w-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-700">
              Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
              {Math.min(pagination.page * pagination.limit, pagination.total)}{" "}
              of {pagination.total} entries
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() =>
                  setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
                }
                disabled={pagination.page === 1}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <ChevronLeftIcon className="h-4 w-4" />
              </button>
              <span className="px-3 py-1 text-sm text-gray-700">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                onClick={() =>
                  setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                }
                disabled={pagination.page === pagination.pages}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <ChevronRightIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* User Activity Summary */}
      {stats?.userActivity && stats.userActivity.length > 0 && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Top Active Users
          </h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                    User
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                    Actions
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                    Active Days
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {stats.userActivity.map((user, idx) => (
                  <tr key={user.UserID} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {user.FullName || user.Username}
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium text-indigo-600">
                      {user.actionCount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-500">
                      {user.activeDays} days
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {showDetailsModal && selectedLog && (
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
              onClick={() => setShowDetailsModal(false)}
            ></div>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-3xl sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">
                    Audit Log Details
                  </h3>
                  <button
                    onClick={() => setShowDetailsModal(false)}
                    className="text-gray-400 hover:text-gray-500"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-500">
                        Timestamp
                      </label>
                      <p className="mt-1 text-sm text-gray-900">
                        {format(
                          new Date(selectedLog.Timestamp),
                          "dd/MM/yyyy HH:mm:ss",
                        )}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-500">
                        User
                      </label>
                      <p className="mt-1 text-sm text-gray-900">
                        {selectedLog.FullName ||
                          selectedLog.Username ||
                          "System"}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-500">
                        Action
                      </label>
                      <p className="mt-1">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${getActionColor(selectedLog.Action)}`}
                        >
                          {selectedLog.Action}
                        </span>
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-500">
                        Table / Record
                      </label>
                      <p className="mt-1 text-sm text-gray-900">
                        {selectedLog.TableName} / {selectedLog.RecordID}
                      </p>
                    </div>
                    {selectedLog.IPAddress && (
                      <div>
                        <label className="block text-sm font-medium text-gray-500">
                          IP Address
                        </label>
                        <p className="mt-1 text-sm text-gray-900">
                          {selectedLog.IPAddress}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="border-t pt-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Data Changes
                    </label>
                    {renderDiff(selectedLog.OldValue, selectedLog.NewValue)}
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={() => setShowDetailsModal(false)}
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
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

export default AuditLog;
