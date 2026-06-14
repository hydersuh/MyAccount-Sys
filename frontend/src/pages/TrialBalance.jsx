import React, { useState, useEffect } from "react";
import api from "../api/client";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

function TrialBalance() {
  const [trialBalance, setTrialBalance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categorizedData, setCategorizedData] = useState({});
  const [summary, setSummary] = useState({
    totalDebit: 0,
    totalCredit: 0,
    groupTotals: {},
  });

  useEffect(() => {
    fetchTrialBalance();
  }, []);

  // Function to check if an account has zero balance
  const hasZeroBalance = (item) => {
    // Calculate the final balance (Debit or Credit)
    let balance = 0;
    if (item.BalanceType === "Dr") {
      balance =
        (item.OpeningBalance || 0) +
        (item.TotalDebit || 0) -
        (item.TotalCredit || 0);
    } else {
      balance =
        (item.OpeningBalance || 0) +
        (item.TotalCredit || 0) -
        (item.TotalDebit || 0);
    }

    return balance === 0;
  };

  const fetchTrialBalance = async () => {
    try {
      const response = await api.get("/reports/trial-balance");

      // Filter out ledgers with zero balance
      const filteredData = response.data.filter(
        (item) => !hasZeroBalance(item),
      );

      setTrialBalance(filteredData);

      // Categorize data by group
      const categorized = {};
      let grandTotalDr = 0;
      let grandTotalCr = 0;
      const groupTotals = {};

      filteredData.forEach((item) => {
        const groupName = item.GroupName || "Ungrouped";

        // Calculate DEBIT balance and CREDIT balance for trial balance
        let debitBalance = 0;
        let creditBalance = 0;
        let closingBalance = 0;
        let closingType = "";

        // Calculate net balance
        const openingBalance = item.OpeningBalance || 0;
        const totalDebit = item.TotalDebit || 0;
        const totalCredit = item.TotalCredit || 0;

        let netBalance = 0;
        if (item.BalanceType === "Dr") {
          netBalance = openingBalance + totalDebit - totalCredit;
        } else {
          netBalance = openingBalance + totalCredit - totalDebit;
        }

        // For Trial Balance: Show balances in Debit or Credit column
        if (netBalance > 0) {
          if (item.BalanceType === "Dr") {
            debitBalance = netBalance;
            creditBalance = 0;
            closingType = "Dr";
          } else {
            debitBalance = 0;
            creditBalance = netBalance;
            closingType = "Cr";
          }
        } else if (netBalance < 0) {
          if (item.BalanceType === "Dr") {
            debitBalance = 0;
            creditBalance = Math.abs(netBalance);
            closingType = "Cr";
          } else {
            debitBalance = Math.abs(netBalance);
            creditBalance = 0;
            closingType = "Dr";
          }
        }

        closingBalance = Math.abs(netBalance);

        const accountData = {
          ...item,
          OpeningBalance: openingBalance,
          TotalDebit: totalDebit,
          TotalCredit: totalCredit,
          debitBalance: debitBalance,
          creditBalance: creditBalance,
          closingBalance: closingBalance,
          closingType: closingType,
        };

        // Group by category
        if (!categorized[groupName]) {
          categorized[groupName] = {
            name: groupName,
            accounts: [],
            subtotalDebit: 0,
            subtotalCredit: 0,
          };
        }

        categorized[groupName].accounts.push(accountData);
        categorized[groupName].subtotalDebit += debitBalance;
        categorized[groupName].subtotalCredit += creditBalance;

        grandTotalDr += debitBalance;
        grandTotalCr += creditBalance;
      });

      // Remove groups that have no accounts after filtering
      Object.keys(categorized).forEach((group) => {
        if (categorized[group].accounts.length === 0) {
          delete categorized[group];
        } else {
          // Calculate group totals for summary
          groupTotals[group] = {
            debit: categorized[group].subtotalDebit,
            credit: categorized[group].subtotalCredit,
            difference:
              categorized[group].subtotalDebit -
              categorized[group].subtotalCredit,
          };
        }
      });

      setCategorizedData(categorized);
      setSummary({
        totalDebit: grandTotalDr,
        totalCredit: grandTotalCr,
        groupTotals,
      });
    } catch (error) {
      console.error("Error fetching trial balance:", error);
    } finally {
      setLoading(false);
    }
  };

  // Function to export to Excel
  const exportToExcel = () => {
    // Prepare data for Excel
    const excelData = [];

    // Add header
    excelData.push(["TRIAL BALANCE REPORT", "", "", "", "", "", ""]);
    excelData.push([
      `Generated on: ${new Date().toLocaleString()}`,
      "",
      "",
      "",
      "",
      "",
      "",
    ]);
    excelData.push([]); // Empty row

    // Add column headers
    excelData.push([
      "Account Code",
      "Account Name",
      "Group",
      "Opening Balance",
      "Debit Balance",
      "Credit Balance",
      "Closing Balance",
    ]);

    // Add data for each group and account
    Object.keys(categorizedData).forEach((groupName) => {
      // Add group header
      excelData.push(["", `=== ${groupName} ===`, "", "", "", "", ""]);

      // Add accounts in the group
      categorizedData[groupName].accounts.forEach((item) => {
        excelData.push([
          item.LedgerCode || "",
          item.LedgerName || "",
          item.GroupName || "",
          item.OpeningBalance !== 0
            ? `${item.OpeningBalance.toFixed(2)} ${item.BalanceType}`
            : "0.00",
          item.debitBalance > 0 ? item.debitBalance.toFixed(2) : "-",
          item.creditBalance > 0 ? item.creditBalance.toFixed(2) : "-",
          item.closingBalance > 0
            ? `${item.closingBalance.toFixed(2)} ${item.closingType}`
            : "0.00",
        ]);
      });

      // Add group subtotal
      excelData.push([
        "",
        "GROUP SUBTOTAL",
        "",
        "",
        categorizedData[groupName].subtotalDebit.toFixed(2),
        categorizedData[groupName].subtotalCredit.toFixed(2),
        Math.abs(
          categorizedData[groupName].subtotalDebit -
            categorizedData[groupName].subtotalCredit,
        ).toFixed(2),
      ]);

      excelData.push([]); // Empty row after each group
    });

    // Add grand total
    excelData.push([]);
    excelData.push([
      "GRAND TOTAL",
      "",
      "",
      "",
      summary.totalDebit.toFixed(2),
      summary.totalCredit.toFixed(2),
      Math.abs(summary.totalDebit - summary.totalCredit).toFixed(2),
    ]);

    // Add balance status
    excelData.push([]);
    const isBalanced = summary.totalDebit === summary.totalCredit;
    excelData.push([
      "BALANCE STATUS:",
      isBalanced ? "BALANCED ✓" : "NOT BALANCED ✗",
      "",
      "",
      isBalanced
        ? ""
        : `Difference: ${Math.abs(summary.totalDebit - summary.totalCredit).toFixed(2)}`,
      "",
      "",
    ]);

    // Create worksheet
    const ws = XLSX.utils.aoa_to_sheet(excelData);

    // Set column widths
    ws["!cols"] = [
      { wch: 15 }, // Account Code
      { wch: 30 }, // Account Name
      { wch: 20 }, // Group
      { wch: 20 }, // Opening Balance
      { wch: 18 }, // Debit Balance
      { wch: 18 }, // Credit Balance
      { wch: 18 }, // Closing Balance
    ];

    // Style the header row
    const headerRange = XLSX.utils.decode_range(ws["!ref"] || "A1:G1");
    for (let C = headerRange.s.c; C <= headerRange.e.c; ++C) {
      const address = XLSX.utils.encode_cell({ r: 3, c: C });
      if (!ws[address]) continue;
      ws[address].s = {
        font: { bold: true, sz: 12 },
        fill: { fgColor: { rgb: "4472C4" } },
        font: { color: { rgb: "FFFFFF" } },
      };
    }

    // Create workbook
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Trial Balance");

    // Export to file
    const fileName = `Trial_Balance_${new Date().toISOString().split("T")[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  // Function to export to CSV
  const exportToCSV = () => {
    const csvData = [];

    // Add header
    csvData.push([
      "Account Code",
      "Account Name",
      "Group",
      "Opening Balance",
      "Debit Balance",
      "Credit Balance",
      "Closing Balance",
    ]);

    // Add data for each account
    Object.keys(categorizedData).forEach((groupName) => {
      categorizedData[groupName].accounts.forEach((item) => {
        csvData.push([
          item.LedgerCode || "",
          item.LedgerName || "",
          item.GroupName || "",
          item.OpeningBalance !== 0
            ? `${item.OpeningBalance.toFixed(2)} ${item.BalanceType}`
            : "0.00",
          item.debitBalance > 0 ? item.debitBalance.toFixed(2) : "0.00",
          item.creditBalance > 0 ? item.creditBalance.toFixed(2) : "0.00",
          item.closingBalance > 0
            ? `${item.closingBalance.toFixed(2)} ${item.closingType}`
            : "0.00",
        ]);
      });
    });

    // Add grand total row
    csvData.push([
      "",
      "",
      "",
      "GRAND TOTAL",
      summary.totalDebit.toFixed(2),
      summary.totalCredit.toFixed(2),
      "",
    ]);

    // Convert to CSV string
    const csvContent = csvData.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const fileName = `Trial_Balance_${new Date().toISOString().split("T")[0]}.csv`;
    saveAs(blob, fileName);
  };

  if (loading) {
    return <div className="text-center py-10">Loading trial balance...</div>;
  }

  // Check if there's any data to display
  if (Object.keys(categorizedData).length === 0) {
    return (
      <div>
        <div className="sm:flex sm:items-center sm:justify-between">
          <div className="sm:flex-auto">
            <h1 className="text-2xl font-semibold text-gray-900">
              Trial Balance
            </h1>
            <p className="mt-2 text-sm text-gray-700">
              Categorized summary of all ledger balances as of current date
            </p>
          </div>
        </div>
        <div className="mt-8 text-center py-12 bg-gray-50 rounded-lg">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">
            No accounts with balance
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            All ledger accounts have zero balance.
          </p>
        </div>
      </div>
    );
  }

  const isBalanced = summary.totalDebit === summary.totalCredit;

  return (
    <div>
      <div className="sm:flex sm:items-center sm:justify-between">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">
            Trial Balance
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Categorized summary of all ledger balances as of current date
            <span className="text-gray-500 ml-2">
              (Showing only accounts with non-zero balance)
            </span>
          </p>
        </div>

        {/* Export Buttons */}
        <div className="mt-4 sm:mt-0 flex gap-3">
          <button
            onClick={exportToExcel}
            className="inline-flex items-center gap-2 rounded-md bg-green-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"
              />
            </svg>
            Export to Excel
          </button>
          <button
            onClick={exportToCSV}
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            Export to CSV
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="bg-green-50 rounded-lg px-4 py-3 border border-green-200">
          <div className="text-sm text-green-600 font-medium">Total Debits</div>
          <div className="text-2xl font-bold text-green-700">
            
            {summary.totalDebit.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </div>
        </div>
        <div className="bg-red-50 rounded-lg px-4 py-3 border border-red-200">
          <div className="text-sm text-red-600 font-medium">Total Credits</div>
          <div className="text-2xl font-bold text-red-700">
        
            {summary.totalCredit.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </div>
        </div>
        <div
          className={`rounded-lg px-4 py-3 border ${isBalanced ? "bg-blue-50 border-blue-200" : "bg-yellow-50 border-yellow-200"}`}
        >
          <div className="text-sm text-gray-600 font-medium">Difference</div>
          <div
            className={`text-2xl font-bold ${isBalanced ? "text-blue-700" : "text-yellow-700"}`}
          >
            
            {Math.abs(summary.totalDebit - summary.totalCredit).toLocaleString(
              undefined,
              { minimumFractionDigits: 2, maximumFractionDigits: 2 },
            )}
          </div>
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
                      Debit Balance
                    </th>
                    <th className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">
                      Credit Balance
                    </th>
                    <th className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">
                      Closing Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {Object.keys(categorizedData).map((groupName, groupIndex) => (
                    <React.Fragment key={groupName}>
                      {/* Group Header Row */}
                      <tr className="bg-gray-100">
                        <td
                          colSpan="7"
                          className="px-3 py-2 text-sm font-bold text-gray-900"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{groupName}</span>
                            <span className="text-xs font-normal text-gray-500">
                              ({categorizedData[groupName].accounts.length}{" "}
                              accounts)
                            </span>
                          </div>
                        </td>
                      </tr>

                      {/* Accounts in this group */}
                      {categorizedData[groupName].accounts.map((item) => (
                        <tr key={item.LedgerID} className="hover:bg-gray-50">
                          <td className="whitespace-nowrap px-3 py-3 text-sm text-gray-500">
                            {item.LedgerCode}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-sm font-medium text-gray-900">
                            {item.LedgerName}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-sm text-gray-500">
                            {item.GroupName}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-sm text-gray-500 text-right">
                            {item.OpeningBalance !== 0
                              ? `${item.OpeningBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${item.BalanceType}`
                              : "0.00"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-sm text-right">
                            {item.debitBalance > 0 ? (
                              <span className="text-green-600 font-medium">
                                
                                {item.debitBalance.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                            ) : (
                              <span className="text-gray-400">0.00</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-sm text-right">
                            {item.creditBalance > 0 ? (
                              <span className="text-red-600 font-medium">
                                
                                {item.creditBalance.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                            ) : (
                              <span className="text-gray-400">0.00</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-sm font-medium text-gray-900 text-right">
                            {item.closingBalance > 0 ? (
                              <span
                                className={
                                  item.closingType === "Dr"
                                    ? "text-green-600"
                                    : "text-red-600"
                                }
                              >
                            
                                {item.closingBalance.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}{" "}
                                {item.closingType}
                              </span>
                            ) : (
                              <span className="text-gray-400">0.00</span>
                            )}
                          </td>
                        </tr>
                      ))}

                      {/* Group Subtotal Row */}
                      {categorizedData[groupName].accounts.length > 0 && (
                        <tr className="bg-gray-50 border-t-2 border-gray-300">
                          <td
                            colSpan="4"
                            className="px-3 py-2 text-right text-sm font-semibold text-gray-700"
                          >
                            Group Subtotal
                          </td>
                          <td className="px-3 py-2 text-right text-sm font-semibold text-green-700">
                        
                            {categorizedData[
                              groupName
                            ].subtotalDebit.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td className="px-3 py-2 text-right text-sm font-semibold text-red-700">
                          
                            {categorizedData[
                              groupName
                            ].subtotalCredit.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td className="px-3 py-2 text-right text-sm font-semibold text-gray-700">
                          
                            {Math.abs(
                              categorizedData[groupName].subtotalDebit -
                                categorizedData[groupName].subtotalCredit,
                            ).toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                        </tr>
                      )}

                      {/* Spacer between groups */}
                      {groupIndex < Object.keys(categorizedData).length - 1 && (
                        <tr className="h-2">
                          <td colSpan="7" className="px-3 py-0"></td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>

                {/* GRAND TOTAL Footer */}
                <tfoot className="bg-gray-100 border-t-2 border-gray-400">
                  <tr className="font-bold text-base">
                    <td
                      colSpan="4"
                      className="px-3 py-4 text-right text-gray-900"
                    >
                      GRAND TOTAL
                    </td>
                    <td className="px-3 py-4 text-right text-green-700">
                      
                      {summary.totalDebit.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-3 py-4 text-right text-red-700">
                      {summary.totalCredit.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-3 py-4 text-right text-gray-900">
                      
                      {Math.abs(
                        summary.totalDebit - summary.totalCredit,
                      ).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>

                  {/* Balance Status */}
                  <tr className="bg-white">
                    <td colSpan="7" className="px-3 py-3">
                      {isBalanced ? (
                        <div className="flex items-center justify-center gap-2 text-green-600 font-medium py-2">
                          <svg
                            className="w-5 h-5"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                              clipRule="evenodd"
                            />
                          </svg>
                          ✓ Trial Balance is BALANCED - Debits equal Credits
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-2 text-red-600 font-medium py-2">
                          <svg
                            className="w-5 h-5"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                              clipRule="evenodd"
                            />
                          </svg>
                          ✗ Trial Balance is NOT BALANCED - Difference:
                          {Math.abs(
                            summary.totalDebit - summary.totalCredit,
                          ).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                      )}
                    </td>
                  </tr>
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
