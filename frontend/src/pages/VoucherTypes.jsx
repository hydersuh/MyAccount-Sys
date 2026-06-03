import React, { useState, useEffect } from "react";
import api from "../api/client";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
  DocumentDuplicateIcon,
  ArrowPathIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

function VoucherTypes() {
  const [voucherTypes, setVoucherTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedType, setSelectedType] = useState(null);
  const [resetNumber, setResetNumber] = useState("");
  const [formData, setFormData] = useState({
    VoucherName: "",
    VoucherCode: "",
    Prefix: "",
    StartingNumber: 1,
    Suffix: "",
    IsActive: true,
  });

  useEffect(() => {
    fetchVoucherTypes();
  }, []);

  const fetchVoucherTypes = async () => {
    try {
      const response = await api.get("/vouchers/types");
      setVoucherTypes(response.data);
    } catch (error) {
      console.error("Error fetching voucher types:", error);
      toast.error("Failed to load voucher types");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/vouchers/types/${editingId}`, formData);
        toast.success("Voucher type updated successfully");
      } else {
        await api.post("/vouchers/types", formData);
        toast.success("Voucher type created successfully");
      }
      setShowModal(false);
      resetForm();
      fetchVoucherTypes();
    } catch (error) {
      toast.error(error.response?.data?.error || "Operation failed");
    }
  };

  const handleEdit = (type) => {
    setEditingId(type.VTypeID);
    setFormData({
      VoucherName: type.VoucherName,
      VoucherCode: type.VoucherCode,
      Prefix: type.Prefix || "",
      StartingNumber: type.StartingNumber,
      Suffix: type.Suffix || "",
      IsActive: type.IsActive === 1,
    });
    setShowModal(true);
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/vouchers/types/${selectedType.VTypeID}`);
      toast.success("Voucher type deactivated successfully");
      setShowDeleteModal(false);
      fetchVoucherTypes();
    } catch (error) {
      toast.error(error.response?.data?.error || "Delete failed");
    }
  };

  const handleResetNumber = async () => {
    try {
      await api.post(`/vouchers/types/${selectedType.VTypeID}/reset-number`, {
        newStartingNumber: parseInt(resetNumber),
      });
      toast.success("Voucher number reset successfully");
      setShowResetModal(false);
      fetchVoucherTypes();
    } catch (error) {
      toast.error(error.response?.data?.error || "Reset failed");
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      VoucherName: "",
      VoucherCode: "",
      Prefix: "",
      StartingNumber: 1,
      Suffix: "",
      IsActive: true,
    });
  };

  const openResetModal = (type) => {
    setSelectedType(type);
    setResetNumber(type.StartingNumber);
    setShowResetModal(true);
  };

  if (loading) {
    return <div className="text-center py-10">Loading voucher types...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Voucher Types
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage voucher types, numbering sequences, and formats for all
            transactions
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Add Voucher Type
          </button>
        </div>
      </div>

      {/* Voucher Types Table */}
      <div className="mt-8 bg-white shadow rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Code
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Format
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Current Number
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {voucherTypes.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-gray-500">
                    No voucher types found. Click "Add Voucher Type" to create
                    one.
                  </td>
                </tr>
              ) : (
                voucherTypes.map((type) => (
                  <tr key={type.VTypeID} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm font-mono text-gray-600">
                      {type.VoucherCode}
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      {type.VoucherName}
                    </td>
                    <td className="px-6 py-4 text-sm font-mono text-gray-500">
                      {type.Prefix && (
                        <span className="text-blue-600">{type.Prefix}</span>
                      )}
                      <span className="text-gray-900">[NUMBER]</span>
                      {type.Suffix && (
                        <span className="text-blue-600">{type.Suffix}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-right font-mono font-medium">
                      {type.CurrentNumber}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 text-xs rounded-full ${type.IsActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}
                      >
                        {type.IsActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openResetModal(type)}
                          className="text-orange-600 hover:text-orange-900"
                          title="Reset Number"
                        >
                          <ArrowPathIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(type)}
                          className="text-indigo-600 hover:text-indigo-900"
                          title="Edit"
                        >
                          <PencilIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedType(type);
                            setShowDeleteModal(true);
                          }}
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
                      {editingId ? "Edit Voucher Type" : "Add Voucher Type"}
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
                        Voucher Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.VoucherName}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            VoucherName: e.target.value,
                          })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        placeholder="e.g., Payment, Receipt, Journal"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Voucher Code * (Unique)
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.VoucherCode}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            VoucherCode: e.target.value.toUpperCase(),
                          })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        placeholder="e.g., PAY, REC, JRN"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Prefix
                        </label>
                        <input
                          type="text"
                          value={formData.Prefix}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              Prefix: e.target.value.toUpperCase(),
                            })
                          }
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                          placeholder="e.g., PMT, RCT"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Suffix
                        </label>
                        <input
                          type="text"
                          value={formData.Suffix}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              Suffix: e.target.value.toUpperCase(),
                            })
                          }
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                          placeholder="e.g., /24-25"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Starting Number
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={formData.StartingNumber}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            StartingNumber: parseInt(e.target.value) || 1,
                          })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      />
                      <p className="mt-1 text-xs text-gray-500">
                        Current number will start from this value
                      </p>
                    </div>
                    <div>
                      <label className="flex items-center">
                        <input
                          type="checkbox"
                          checked={formData.IsActive}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              IsActive: e.target.checked,
                            })
                          }
                          className="rounded border-gray-300 text-indigo-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                        />
                        <span className="ml-2 text-sm text-gray-700">
                          Active
                        </span>
                      </label>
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

      {/* Reset Number Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
              onClick={() => setShowResetModal(false)}
            ></div>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-orange-100 sm:mx-0 sm:h-10 sm:w-10">
                    <ArrowPathIcon className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                    <h3 className="text-lg font-medium text-gray-900">
                      Reset Voucher Number
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500">
                        Reset the current number for{" "}
                        <strong>{selectedType?.VoucherName}</strong>. This will
                        affect all future vouchers of this type.
                      </p>
                      <div className="mt-4">
                        <label className="block text-sm font-medium text-gray-700">
                          New Starting Number
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={resetNumber}
                          onChange={(e) => setResetNumber(e.target.value)}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={handleResetNumber}
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-orange-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Reset
                </button>
                <button
                  onClick={() => setShowResetModal(false)}
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Cancel
                </button>
              </div>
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
                      Deactivate Voucher Type
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500">
                        Are you sure you want to deactivate{" "}
                        <strong>{selectedType?.VoucherName}</strong>? This will
                        hide it from selection in new entries but won't affect
                        existing vouchers.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={handleDelete}
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-red-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Deactivate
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

export default VoucherTypes;
