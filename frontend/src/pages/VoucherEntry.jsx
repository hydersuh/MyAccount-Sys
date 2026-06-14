import React, { useState, useEffect } from "react";
import api from "../api/client";
import { PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

function VoucherEntry() {
  const [voucherTypes, setVoucherTypes] = useState([]);
  const [selectedType, setSelectedType] = useState("");
  const [voucherNo, setVoucherNo] = useState("");
  const [entryDate, setEntryDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [narration, setNarration] = useState("");
  const [details, setDetails] = useState([
    { LedgerID: "", Debit: 0, Credit: 0, Description: "" },
  ]);
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchVoucherTypes();
    fetchLedgers();
  }, []);

  useEffect(() => {
    if (selectedType) {
      fetchNextVoucher();
    }
  }, [selectedType]);

  const fetchVoucherTypes = async () => {
    try {
      const response = await api.get("/vouchers/types");
      setVoucherTypes(response.data);
    } catch (error) {
      console.error("Error fetching voucher types:", error);
    }
  };

  const fetchLedgers = async () => {
    try {
      const response = await api.get("/vouchers/ledger");
      setLedgers(response.data);
    } catch (error) {
      console.error("Error fetching ledgers:", error);
    }
  };

  const fetchNextVoucher = async () => {
    try {
      const response = await api.get(
        `/transactions/next-voucher/${selectedType}`,
      );
      setVoucherNo(response.data.voucherNo);
    } catch (error) {
      console.error("Error fetching voucher number:", error);
    }
  };

  const addDetail = () => {
    setDetails([
      ...details,
      { LedgerID: "", Debit: 0, Credit: 0, Description: "" },
    ]);
  };

  const removeDetail = (index) => {
    setDetails(details.filter((_, i) => i !== index));
  };

  const updateDetail = (index, field, value) => {
    const newDetails = [...details];
    newDetails[index][field] = value;

    // If Debit is set, set Credit to 0 and vice versa
    if (field === "Debit" && value > 0) {
      newDetails[index].Credit = 0;
    }
    if (field === "Credit" && value > 0) {
      newDetails[index].Debit = 0;
    }

    setDetails(newDetails);
  };

  const calculateTotals = () => {
    const totalDr = details.reduce(
      (sum, d) => sum + (parseFloat(d.Debit) || 0),
      0,
    );
    const totalCr = details.reduce(
      (sum, d) => sum + (parseFloat(d.Credit) || 0),
      0,
    );
    return { totalDr, totalCr, diff: totalDr - totalCr };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const { totalDr, totalCr, diff } = calculateTotals();

    if (diff !== 0) {
      toast.error(
        `Debit and Credit totals must be equal. Difference: ${Math.abs(diff)}`,
      );
      return;
    }

    if (totalDr === 0 && totalCr === 0) {
      toast.error("At least one transaction line is required");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        VTypeID: parseInt(selectedType),
        EntryDate: entryDate,
        FYID: 1,
        Narration: narration,
        details: details.map((d) => ({
          LedgerID: parseInt(d.LedgerID),
          Debit: parseFloat(d.Debit) || 0,
          Credit: parseFloat(d.Credit) || 0,
          Description: d.Description,
        })),
      };

      await api.post("/transactions/journal-entry", payload);
      toast.success("Voucher entry created successfully");

      // Reset form
      setNarration("");
      setDetails([{ LedgerID: "", Debit: 0, Credit: 0, Description: "" }]);
      fetchNextVoucher();
    } catch (error) {
      toast.error(
        error.response?.data?.error || "Failed to create voucher entry",
      );
    } finally {
      setLoading(false);
    }
  };

  const { totalDr, totalCr, diff } = calculateTotals();

  // Sort ledgers alphabetically by name for better usability
  const sortedLedgers = [...ledgers].sort((a, b) =>
    a.LedgerName.localeCompare(b.LedgerName),
  );

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">
        Voucher Entry
      </h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white shadow rounded-lg p-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Voucher Type
              </label>
              <select
                required
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">Select Voucher Type</option>
                {voucherTypes.map((type) => (
                  <option key={type.VTypeID} value={type.VTypeID}>
                    {type.VoucherName} ({type.VoucherCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Voucher No
              </label>
              <input
                type="text"
                readOnly
                value={voucherNo}
                className="mt-1 block w-full rounded-md border-gray-300 bg-gray-50 shadow-sm sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Entry Date
              </label>
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700">
              Narration
            </label>
            <textarea
              required
              rows="2"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              placeholder="Enter narration for this transaction"
            />
          </div>
        </div>

        <div className="bg-white shadow rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h2 className="text-lg font-medium text-gray-900">
              Transaction Details
            </h2>
            <button
              type="button"
              onClick={addDetail}
              className="inline-flex items-center px-3 py-1 border border-transparent text-sm font-medium rounded-md text-indigo-600 bg-indigo-100 hover:bg-indigo-200"
            >
              <PlusIcon className="h-4 w-4 mr-1" />
              Add Line
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ledger
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Debit
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Credit
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Description
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="bg-white divide-y divide-gray-200">
                {details.map((detail, index) => (
                  <tr key={index}>
                    <td className="px-6 py-4">
                      <select
                        required
                        value={detail.LedgerID}
                        onChange={(e) =>
                          updateDetail(index, "LedgerID", e.target.value)
                        }
                        className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        size="1"
                      >
                        <option value="">-- Select Ledger --</option>
                        {sortedLedgers.map((ledger) => (
                          <option key={ledger.LedgerID} value={ledger.LedgerID}>
                            {ledger.LedgerName} ({ledger.LedgerCode})
                          </option>
                        ))}
                      </select>
                      <small className="text-xs text-gray-500 mt-1 block">
                        Tip: Type first letter(s) to jump to ledger
                      </small>
                    </td>
                    <td className="px-6 py-4">
                      <input
                        type="number"
                        step="0.01"
                        value={detail.Debit}
                        onChange={(e) =>
                          updateDetail(
                            index,
                            "Debit",
                            parseFloat(e.target.value) || 0,
                          )
                        }
                        className="block w-full text-right rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      />
                    </td>
                    <td className="px-6 py-4">
                      <input
                        type="number"
                        step="0.01"
                        value={detail.Credit}
                        onChange={(e) =>
                          updateDetail(
                            index,
                            "Credit",
                            parseFloat(e.target.value) || 0,
                          )
                        }
                        className="block w-full text-right rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      />
                    </td>
                    <td className="px-6 py-4">
                      <input
                        type="text"
                        value={detail.Description}
                        onChange={(e) =>
                          updateDetail(index, "Description", e.target.value)
                        }
                        className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        placeholder="Optional"
                      />
                    </td>
                    <td className="px-6 py-4 text-right">
                      {details.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDetail(index)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50">
                <tr>
                  <td
                    colSpan="2"
                    className="px-6 py-4 text-right font-medium text-gray-900"
                  >
                    Total Debit: {totalDr.toLocaleString()}
                  </td>
                  <td
                    colSpan="2"
                    className="px-6 py-4 text-left font-medium text-gray-900"
                  >
                    Total Credit: {totalCr.toLocaleString()}
                  </td>
                  <td className="px-6 py-4"></td>
                </tr>

                {diff !== 0 && (
                  <tr>
                    <td
                      colSpan="5"
                      className="px-6 py-2 text-right text-sm text-red-600"
                    >
                      Difference: {Math.abs(diff).toLocaleString()}
                    </td>
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
        </div>

        <div className="flex justify-end space-x-3">
          <button
            type="button"
            onClick={() => {
              setNarration("");
              setDetails([
                { LedgerID: "", Debit: 0, Credit: 0, Description: "" },
              ]);
            }}
            className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            Reset
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
          >
            {loading ? "Saving..." : "Save Voucher"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default VoucherEntry;
