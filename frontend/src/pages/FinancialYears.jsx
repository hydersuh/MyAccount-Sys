import React, { useState, useEffect } from "react";
import api from "../api/client";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";
import { format } from "date-fns";

function FinancialYears() {
  const [financialYears, setFinancialYears] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [selectedFY, setSelectedFY] = useState(null);
  const [formData, setFormData] = useState({
    FYName: "",
    StartDate: "",
    EndDate: "",
    IsActive: 0,
    Notes: "",
  });

  useEffect(() => {
    fetchFinancialYears();
  }, []);

  const fetchFinancialYears = async () => {
    try {
      const response = await api.get("/financial-years");
      setFinancialYears(response.data);
    } catch (error) {
      console.error("Error fetching financial years:", error);
      toast.error("Failed to load financial years");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        // Update existing
        await api.put(`/financial-years/${editingId}`, formData);
        toast.success("Financial year updated successfully");
      } else {
        // Create new
        await api.post("/financial-years", formData);
        toast.success("Financial year created successfully");
      }
      setShowModal(false);
      resetForm();
      fetchFinancialYears();
    } catch (error) {
      toast.error(
        error.response?.data?.error ||
          `Failed to ${editingId ? "update" : "create"} financial year`,
      );
    }
  };

  const handleEdit = (fy) => {
    setEditingId(fy.FYID);
    setFormData({
      FYName: fy.FYName,
      StartDate: fy.StartDate.split("T")[0], // Format date for input
      EndDate: fy.EndDate.split("T")[0],
      IsActive: fy.IsActive,
      Notes: fy.Notes || "",
    });
    setShowModal(true);
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/financial-years/${selectedFY.FYID}`);
      toast.success("Financial year deleted successfully");
      setShowDeleteModal(false);
      fetchFinancialYears();
    } catch (error) {
      toast.error(
        error.response?.data?.error || "Failed to delete financial year",
      );
    }
  };

  const handleSetActive = async (id) => {
    try {
      // First, deactivate all others
      const activeFY = financialYears.find((fy) => fy.IsActive === 1);
      if (activeFY) {
        await api.put(`/financial-years/${activeFY.FYID}`, { IsActive: 0 });
      }
      // Then activate the selected one
      await api.put(`/financial-years/${id}`, { IsActive: 1 });
      toast.success("Financial year set as active");
      fetchFinancialYears();
    } catch (error) {
      toast.error("Failed to update financial year");
    }
  };

  const handleClose = async (id) => {
    if (
      window.confirm(
        "Are you sure you want to close this financial year? This action cannot be undone.",
      )
    ) {
      try {
        await api.put(`/financial-years/${id}`, { IsClosed: 1 });
        toast.success("Financial year closed successfully");
        fetchFinancialYears();
      } catch (error) {
        toast.error("Failed to close financial year");
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      FYName: "",
      StartDate: "",
      EndDate: "",
      IsActive: 0,
      Notes: "",
    });
  };

  const openDeleteModal = (fy) => {
    setSelectedFY(fy);
    setShowDeleteModal(true);
  };

  if (loading) {
    return <div className="text-center py-10">Loading financial years...</div>;
  }

  return (
    <div>
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">
            Financial Years
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage accounting periods and financial years
          </p>
        </div>
        <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Add Financial Year
          </button>
        </div>
      </div>

      <div className="mt-8 flex flex-col">
        <div className="-my-2 -mx-4 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <div className="inline-block min-w-full py-2 align-middle md:px-6 lg:px-8">
            <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
              <table className="min-w-full divide-y divide-gray-300">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                      Start Date
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                      End Date
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                      Status
                    </th>
                    <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {financialYears.length === 0 ? (
                    <tr>
                      <td
                        colSpan="5"
                        className="text-center py-8 text-gray-500"
                      >
                        No financial years found. Click "Add Financial Year" to
                        create one.
                      </td>
                    </tr>
                  ) : (
                    financialYears.map((fy) => (
                      <tr key={fy.FYID} className="hover:bg-gray-50">
                        <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                          {fy.FYName}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                          {format(new Date(fy.StartDate), "dd/MM/yyyy")}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                          {format(new Date(fy.EndDate), "dd/MM/yyyy")}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          {fy.IsActive === 1 ? (
                            <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                              Active
                            </span>
                          ) : fy.IsClosed === 1 ? (
                            <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
                              Closed
                            </span>
                          ) : (
                            <span className="px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800">
                              Inactive
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-sm text-right">
                          <div className="flex justify-end gap-2">
                            {!fy.IsActive && !fy.IsClosed && (
                              <button
                                onClick={() => handleSetActive(fy.FYID)}
                                className="text-green-600 hover:text-green-900 font-medium"
                                title="Set as Active"
                              >
                                Set Active
                              </button>
                            )}

                            {!fy.IsClosed && (
                              <>
                                <button
                                  onClick={() => handleEdit(fy)}
                                  className="text-indigo-600 hover:text-indigo-900"
                                  title="Edit"
                                >
                                  <PencilIcon className="h-4 w-4" />
                                </button>

                                <button
                                  onClick={() => handleClose(fy.FYID)}
                                  className="text-orange-600 hover:text-orange-900"
                                  title="Close Year"
                                >
                                  Close
                                </button>
                              </>
                            )}

                            <button
                              onClick={() => openDeleteModal(fy)}
                              className="text-red-600 hover:text-red-900"
                              title="Delete"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
              onClick={() => setShowModal(false)}
            ></div>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <form onSubmit={handleSubmit}>
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-medium text-gray-900">
                      {editingId ? "Edit Financial Year" : "Add Financial Year"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="text-gray-400 hover:text-gray-500"
                    >
                      <XMarkIcon className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Year Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.FYName}
                        onChange={(e) =>
                          setFormData({ ...formData, FYName: e.target.value })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        placeholder="e.g., FY 2024-2025"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Start Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={formData.StartDate}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            StartDate: e.target.value,
                          })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        End Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={formData.EndDate}
                        onChange={(e) =>
                          setFormData({ ...formData, EndDate: e.target.value })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="flex items-center">
                        <input
                          type="checkbox"
                          checked={formData.IsActive === 1}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              IsActive: e.target.checked ? 1 : 0,
                            })
                          }
                          className="rounded border-gray-300 text-indigo-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                        />
                        <span className="ml-2 text-sm text-gray-700">
                          Set as Active Financial Year
                        </span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Notes (Optional)
                      </label>
                      <textarea
                        rows="3"
                        value={formData.Notes}
                        onChange={(e) =>
                          setFormData({ ...formData, Notes: e.target.value })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        placeholder="Additional notes about this financial year..."
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                  <button
                    type="submit"
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    {editingId ? "Update" : "Create"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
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
                      Delete Financial Year
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500">
                        Are you sure you want to delete{" "}
                        <strong>{selectedFY?.FYName}</strong>? This action
                        cannot be undone and will remove all associated data.
                      </p>
                      {selectedFY?.IsActive === 1 && (
                        <p className="mt-2 text-sm text-red-600">
                          Warning: This is the active financial year. Deleting
                          it may cause issues.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={handleDelete}
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-red-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Delete
                </button>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FinancialYears;
