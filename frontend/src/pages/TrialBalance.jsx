import React, { useState, useEffect } from "react";
import api from "../api/client";

function TrialBalance() {
  const [trialBalance, setTrialBalance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalDebit, setTotalDebit] = useState(0);
  const [totalCredit, setTotalCredit] = useState(0);

  useEffect(() => {
    fetchTrialBalance();
  }, []);

  const fetchTrialBalance = async () => {
    try {
      const response = await api.get("/reports/trial-balance");
      setTrialBalance(response.data);

      let totalDr = 0,
        totalCr = 0;
      response.data.forEach((item) => {
        totalDr +=
          item.OpeningBalance +
          (item.BalanceType === "Dr" ? item.TotalDebit - item.TotalCredit : 0);
        totalCr +=
          item.OpeningBalance +
          (item.BalanceType === "Cr" ? item.TotalCredit - item.TotalDebit : 0);
      });
      setTotalDebit(totalDr);
      setTotalCredit(totalCr);
    } catch (error) {
      console.error("Error fetching trial balance:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-10">Loading trial balance...</div>;
  }

  return (
    <div>
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">
            Trial Balance
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Summary of all ledger balances as of current date
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-col">
        <div className="-my-2 -mx-4 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <div className="inline-block min-w-full py-2 align-middle md:px-6 lg:px-8">
            <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
              <table className="min-w-full divide-y divide-gray-300">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Account Code
                    </th>
                    <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Account Name
                    </th>
                    <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Group
                    </th>
                    <th className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">
                      Opening Balance
                    </th>
                    <th className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">
                      Debit
                    </th>
                    <th className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">
                      Credit
                    </th>
                    <th className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">
                      Closing Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {trialBalance.map((item) => (
                    <tr key={item.LedgerID}>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                        {item.LedgerCode}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm font-medium text-gray-900">
                        {item.LedgerName}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                        {item.GroupName}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 text-right">
                        ${item.OpeningBalance?.toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-green-600 text-right">
                        $
                        {(item.BalanceType === "Dr"
                          ? item.OpeningBalance +
                            item.TotalDebit -
                            item.TotalCredit
                          : item.TotalDebit
                        ).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-red-600 text-right">
                        $
                        {(item.BalanceType === "Cr"
                          ? item.OpeningBalance +
                            item.TotalCredit -
                            item.TotalDebit
                          : item.TotalCredit
                        ).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm font-medium text-gray-900 text-right">
                        ${item.closingBalance?.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50">
                  <tr>
                    <td
                      colSpan="4"
                      className="px-3 py-4 text-right font-bold text-gray-900"
                    >
                      Totals
                    </td>
                    <td className="px-3 py-4 text-right font-bold text-green-600">
                      ${totalDebit.toLocaleString()}
                    </td>
                    <td className="px-3 py-4 text-right font-bold text-red-600">
                      ${totalCredit.toLocaleString()}
                    </td>
                    <td className="px-3 py-4 text-right font-bold text-gray-900">
                      ${Math.abs(totalDebit - totalCredit).toLocaleString()}
                    </td>
                  </tr>
                  {totalDebit === totalCredit ? (
                    <tr>
                      <td
                        colSpan="7"
                        className="px-3 py-2 text-center text-green-600 font-medium"
                      >
                        ✓ Trial Balance is balanced
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <td
                        colSpan="7"
                        className="px-3 py-2 text-center text-red-600 font-medium"
                      >
                        ✗ Trial Balance is not balanced. Difference: $
                        {Math.abs(totalDebit - totalCredit).toLocaleString()}
                      </td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TrialBalance;
