import React, { useState, useEffect } from "react";
import api from "../api/client";
import { PlusIcon, PencilIcon } from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

function Ledgers() {
  const [ledgers, setLedgers] = useState([]);
  const [subGroups, setSubGroups] = useState([]); // Changed from groups to subGroups
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    AccName: "",
    AccCode: "",
    SubGroupID: "",
    OpeningBalance: 0,
    BalanceType: "Dr",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLedgers();
    fetchSubGroups(); // Changed from fetchGroups
  }, []);

  const fetchLedgers = async () => {
    try {
      const response = await api.get("/ledgers");
      setLedgers(response.data);
    } catch (error) {
      console.error("Error fetching ledgers:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubGroups = async () => {
    try {
      // Assuming you have an endpoint that returns SubGroups
      const response = await api.get("/ledgers/subgroups");
      setSubGroups(response.data);
    } catch (error) {
      console.error("Error fetching subgroups:", error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ledgers", formData);
      toast.success("Ledger created successfully");
      setShowModal(false);
      fetchLedgers();
      setFormData({
        AccName: "",
        AccCode: "",
        SubGroupID: "",
        OpeningBalance: 0,
        BalanceType: "Dr",
      });
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to create ledger");
    }
  };

  // Helper function to organize ledgers under their SubGroups
  const organizeLedgersBySubGroup = () => {
    const organized = {};
    ledgers.forEach((ledger) => {
      const subGroupId = ledger.SubGroupID;
      if (!organized[subGroupId]) {
        organized[subGroupId] = {
          subGroupName: ledger.SubGroupName,
          subGroupId: subGroupId,
          ledgers: [],
        };
      }
      organized[subGroupId].ledgers.push(ledger);
    });
    return Object.values(organized);
  };

  if (loading) {
    return <div className="text-center py-10">Loading ledgers...</div>;
  }

  const organizedLedgers = organizeLedgersBySubGroup();

  return (
    <div>
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">Ledgers</h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage all your accounting ledgers/accounts
          </p>
        </div>

        <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:w-auto"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Add Ledger
          </button>
        </div>
      </div>

      <div className="mt-8 flex flex-col">
        <div className="-my-2 -mx-4 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <div className="inline-block min-w-full py-2 align-middle md:px-6 lg:px-8">
            <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
              {/* Display ledgers grouped by SubGroup */}
              {organizedLedgers.map((subGroup) => (
                <div key={subGroup.subGroupId} className="mb-6">
                  <h2 className="bg-gray-100 px-4 py-2 text-lg font-semibold text-gray-800">
                    {subGroup.subGroupName}
                  </h2>
                  <table className="min-w-full divide-y divide-gray-300">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                          Code
                        </th>
                        <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                          Account Name
                        </th>
                        <th className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">
                          Opening Balance
                        </th>
                        <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                          Type
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                      {subGroup.ledgers.map((ledger) => (
                        <tr key={ledger.AcNo}>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                            {ledger.AccCode}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm font-medium text-gray-900">
                            {ledger.AccName}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 text-right">
                            ${ledger.OpeningBalance?.toLocaleString()}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                            {ledger.BalanceType}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modal - Update dropdown to use SubGroups */}
      {showModal && (
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"></div>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <form onSubmit={handleSubmit}>
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">
                    Add New Ledger
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Account Name
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.AccName}
                        onChange={(e) =>
                          setFormData({ ...formData, AccName: e.target.value })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Account Code
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.AccCode}
                        onChange={(e) =>
                          setFormData({ ...formData, AccCode: e.target.value })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Sub Group
                      </label>
                      <select
                        required
                        value={formData.SubGroupID}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            SubGroupID: e.target.value,
                          })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      >
                        <option value="">Select Sub Group</option>
                        {subGroups.map((subGroup) => (
                          <option
                            key={subGroup.SubGroupID}
                            value={subGroup.SubGroupID}
                          >
                            {subGroup.SubGroupName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Opening Balance
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.OpeningBalance}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            OpeningBalance: parseFloat(e.target.value),
                          })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Balance Type
                      </label>
                      <select
                        value={formData.BalanceType}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            BalanceType: e.target.value,
                          })
                        }
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      >
                        <option value="Dr">Debit (Dr)</option>
                        <option value="Cr">Credit (Cr)</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                  <button
                    type="submit"
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    Create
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
    </div>
  );
}

export default Ledgers;
