import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Box,
  Paper,
  Typography,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Card,
  CardContent,
  Chip,
  IconButton,
  Tooltip,
  ToggleButton,
  ToggleButtonGroup,
  FormControlLabel,
  Switch,
} from "@mui/material";
import {
  Download as DownloadIcon,
  Compare as CompareIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
} from "@mui/icons-material";
import { DatePicker } from "@mui/x-date-pickers";
import { format } from "date-fns";

const ProfitLoss = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [financialYears, setFinancialYears] = useState([]);
  const [selectedFY, setSelectedFY] = useState("");
  const [presentation, setPresentation] = useState("nature");
  const [compareWithPrevious, setCompareWithPrevious] = useState(false);
  const [customDateRange, setCustomDateRange] = useState({
    startDate: null,
    endDate: null,
  });
  const [dateRangeType, setDateRangeType] = useState("fy");

  useEffect(() => {
    fetchFinancialYears();
  }, []);

  useEffect(() => {
    if (selectedFY || (customDateRange.startDate && customDateRange.endDate)) {
      fetchData();
    }
  }, [
    selectedFY,
    presentation,
    compareWithPrevious,
    customDateRange,
    dateRangeType,
  ]);

  const fetchFinancialYears = async () => {
    try {
      const response = await axios.get("/api/financial-years-list");
      setFinancialYears(response.data);
      if (response.data.length > 0) {
        setSelectedFY(response.data[0].FYID);
      }
    } catch (error) {
      console.error("Error fetching financial years:", error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      let url = "/api/ifrs/profit-loss?";
      if (dateRangeType === "fy" && selectedFY) {
        url += `fyid=${selectedFY}&`;
      } else if (
        dateRangeType === "custom" &&
        customDateRange.startDate &&
        customDateRange.endDate
      ) {
        url += `startDate=${format(customDateRange.startDate, "yyyy-MM-dd")}&endDate=${format(customDateRange.endDate, "yyyy-MM-dd")}&`;
      }
      url += `presentation=${presentation}&compareWithPrevious=${compareWithPrevious}`;

      const response = await axios.get(url);
      setData(response.data);
    } catch (error) {
      console.error("Error fetching profit/loss data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      let url = "/api/ifrs/export/profit-loss?";
      if (dateRangeType === "fy" && selectedFY) {
        url += `fyid=${selectedFY}&`;
      } else if (
        dateRangeType === "custom" &&
        customDateRange.startDate &&
        customDateRange.endDate
      ) {
        url += `startDate=${format(customDateRange.startDate, "yyyy-MM-dd")}&endDate=${format(customDateRange.endDate, "yyyy-MM-dd")}&`;
      }
      url += "format=csv";

      window.open(url, "_blank");
    } catch (error) {
      console.error("Error exporting data:", error);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const getVarianceColor = (current, previous) => {
    if (!previous) return "default";
    return current > previous ? "success" : "error";
  };

  const getVarianceIcon = (current, previous) => {
    if (!previous) return null;
    return current > previous ? (
      <TrendingUpIcon fontSize="small" />
    ) : (
      <TrendingDownIcon fontSize="small" />
    );
  };

  const calculateVariance = (current, previous) => {
    if (!previous) return null;
    const variance = (((current - previous) / previous) * 100).toFixed(1);
    return variance;
  };

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="400px"
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box p={3}>
      {/* Header */}
      <Paper
        elevation={0}
        sx={{ p: 3, mb: 3, bgcolor: "primary.main", color: "white" }}
      >
        <Typography variant="h4" gutterBottom>
          Statement of Profit or Loss
        </Typography>
        <Typography variant="subtitle1">
          IFRS 18 Compliant | Presentation by{" "}
          {presentation === "nature" ? "Nature" : "Function"}
        </Typography>
      </Paper>

      {/* Filters */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={3}>
            <ToggleButtonGroup
              value={dateRangeType}
              exclusive
              onChange={(e, val) => val && setDateRangeType(val)}
              size="small"
            >
              <ToggleButton value="fy">Financial Year</ToggleButton>
              <ToggleButton value="custom">Custom Range</ToggleButton>
            </ToggleButtonGroup>
          </Grid>

          {dateRangeType === "fy" ? (
            <Grid item xs={12} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Financial Year</InputLabel>
                <Select
                  value={selectedFY}
                  onChange={(e) => setSelectedFY(e.target.value)}
                  label="Financial Year"
                >
                  {financialYears.map((fy) => (
                    <MenuItem key={fy.FYID} value={fy.FYID}>
                      {fy.FYName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          ) : (
            <>
              <Grid item xs={12} md={3}>
                <DatePicker
                  label="Start Date"
                  value={customDateRange.startDate}
                  onChange={(date) =>
                    setCustomDateRange({ ...customDateRange, startDate: date })
                  }
                  slotProps={{ textField: { size: "small", fullWidth: true } }}
                />
              </Grid>
              <Grid item xs={12} md={3}>
                <DatePicker
                  label="End Date"
                  value={customDateRange.endDate}
                  onChange={(date) =>
                    setCustomDateRange({ ...customDateRange, endDate: date })
                  }
                  slotProps={{ textField: { size: "small", fullWidth: true } }}
                />
              </Grid>
            </>
          )}

          <Grid item xs={12} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Presentation</InputLabel>
              <Select
                value={presentation}
                onChange={(e) => setPresentation(e.target.value)}
                label="Presentation"
              >
                <MenuItem value="nature">By Nature</MenuItem>
                <MenuItem value="function">By Function</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} md={2}>
            <FormControlLabel
              control={
                <Switch
                  checked={compareWithPrevious}
                  onChange={(e) => setCompareWithPrevious(e.target.checked)}
                  size="small"
                />
              }
              label="Compare"
            />
          </Grid>

          <Grid item xs={12} md={2}>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleExport}
              size="small"
            >
              Export
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {data && (
        <>
          {/* Summary Cards */}
          <Grid container spacing={3} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6} md={3}>
              <Card>
                <CardContent>
                  <Typography
                    color="textSecondary"
                    gutterBottom
                    variant="body2"
                  >
                    Total Revenue
                  </Typography>
                  <Typography variant="h5">
                    {formatCurrency(data.current.revenue.total)}
                  </Typography>
                  {data.hasComparison && (
                    <Box display="flex" alignItems="center" gap={1} mt={1}>
                      {getVarianceIcon(
                        data.current.revenue.total,
                        data.previous.revenue.total,
                      )}
                      <Typography
                        variant="caption"
                        color={getVarianceColor(
                          data.current.revenue.total,
                          data.previous.revenue.total,
                        )}
                      >
                        {calculateVariance(
                          data.current.revenue.total,
                          data.previous.revenue.total,
                        )}
                        % vs previous
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Card>
                <CardContent>
                  <Typography
                    color="textSecondary"
                    gutterBottom
                    variant="body2"
                  >
                    Total Expenses
                  </Typography>
                  <Typography variant="h5">
                    {formatCurrency(data.current.totalExpenses)}
                  </Typography>
                  {data.hasComparison && (
                    <Box display="flex" alignItems="center" gap={1} mt={1}>
                      {getVarianceIcon(
                        -data.current.totalExpenses,
                        -data.previous.totalExpenses,
                      )}
                      <Typography
                        variant="caption"
                        color={getVarianceColor(
                          -data.current.totalExpenses,
                          -data.previous.totalExpenses,
                        )}
                      >
                        {calculateVariance(
                          data.current.totalExpenses,
                          data.previous.totalExpenses,
                        )}
                        % vs previous
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Card>
                <CardContent>
                  <Typography
                    color="textSecondary"
                    gutterBottom
                    variant="body2"
                  >
                    Profit Before Tax
                  </Typography>
                  <Typography
                    variant="h5"
                    color={
                      data.current.profitBeforeTax >= 0
                        ? "success.main"
                        : "error.main"
                    }
                  >
                    {formatCurrency(data.current.profitBeforeTax)}
                  </Typography>
                  {data.hasComparison && (
                    <Box display="flex" alignItems="center" gap={1} mt={1}>
                      {getVarianceIcon(
                        data.current.profitBeforeTax,
                        data.previous.profitBeforeTax,
                      )}
                      <Typography
                        variant="caption"
                        color={getVarianceColor(
                          data.current.profitBeforeTax,
                          data.previous.profitBeforeTax,
                        )}
                      >
                        {calculateVariance(
                          data.current.profitBeforeTax,
                          data.previous.profitBeforeTax,
                        )}
                        % vs previous
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Card>
                <CardContent>
                  <Typography
                    color="textSecondary"
                    gutterBottom
                    variant="body2"
                  >
                    Net Profit
                  </Typography>
                  <Typography
                    variant="h5"
                    color={
                      data.current.netProfit >= 0
                        ? "success.main"
                        : "error.main"
                    }
                  >
                    {formatCurrency(data.current.netProfit)}
                  </Typography>
                  {data.hasComparison && (
                    <Box display="flex" alignItems="center" gap={1} mt={1}>
                      {getVarianceIcon(
                        data.current.netProfit,
                        data.previous.netProfit,
                      )}
                      <Typography
                        variant="caption"
                        color={getVarianceColor(
                          data.current.netProfit,
                          data.previous.netProfit,
                        )}
                      >
                        {calculateVariance(
                          data.current.netProfit,
                          data.previous.netProfit,
                        )}
                        % vs previous
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Main Table */}
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "grey.100" }}>
                  <TableCell>
                    <strong>Particulars</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>Current Period</strong>
                  </TableCell>
                  {data.hasComparison && (
                    <>
                      <TableCell align="right">
                        <strong>Previous Period</strong>
                      </TableCell>
                      <TableCell align="right">
                        <strong>Change (%)</strong>
                      </TableCell>
                    </>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {/* Revenue Section */}
                <TableRow sx={{ bgcolor: "grey.50" }}>
                  <TableCell colSpan={data.hasComparison ? 4 : 2}>
                    <strong>Revenue</strong>
                  </TableCell>
                </TableRow>
                {data.current.revenue.items.map((item) => (
                  <TableRow key={item.LedgerID}>
                    <TableCell sx={{ pl: 4 }}>{item.LedgerName}</TableCell>
                    <TableCell align="right">
                      {formatCurrency(item.Amount)}
                    </TableCell>
                    {data.hasComparison && (
                      <>
                        <TableCell align="right">
                          {data.previous.revenue.items.find(
                            (i) => i.LedgerID === item.LedgerID,
                          )
                            ? formatCurrency(
                                data.previous.revenue.items.find(
                                  (i) => i.LedgerID === item.LedgerID,
                                ).Amount,
                              )
                            : "-"}
                        </TableCell>
                        <TableCell align="right">
                          {data.previous.revenue.items.find(
                            (i) => i.LedgerID === item.LedgerID,
                          ) && (
                            <Chip
                              label={`${calculateVariance(item.Amount, data.previous.revenue.items.find((i) => i.LedgerID === item.LedgerID).Amount)}%`}
                              size="small"
                              color={getVarianceColor(
                                item.Amount,
                                data.previous.revenue.items.find(
                                  (i) => i.LedgerID === item.LedgerID,
                                ).Amount,
                              )}
                            />
                          )}
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell>
                    <strong>Total Revenue</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(data.current.revenue.total)}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <>
                      <TableCell align="right">
                        <strong>
                          {formatCurrency(data.previous?.revenue?.total || 0)}
                        </strong>
                      </TableCell>
                      <TableCell align="right">
                        <Chip
                          label={`${calculateVariance(data.current.revenue.total, data.previous?.revenue?.total || 0)}%`}
                          size="small"
                          color={getVarianceColor(
                            data.current.revenue.total,
                            data.previous?.revenue?.total || 0,
                          )}
                        />
                      </TableCell>
                    </>
                  )}
                </TableRow>

                {/* Expenses Section */}
                <TableRow sx={{ bgcolor: "grey.50" }}>
                  <TableCell colSpan={data.hasComparison ? 4 : 2}>
                    <strong>Expenses</strong>
                  </TableCell>
                </TableRow>

                {presentation === "nature" ? (
                  Object.entries(data.current.expensesByNature).map(
                    ([nature, natureData]) => (
                      <React.Fragment key={nature}>
                        <TableRow>
                          <TableCell sx={{ pl: 2 }}>
                            <strong>{nature}</strong>
                          </TableCell>
                          <TableCell align="right">
                            <strong>{formatCurrency(natureData.total)}</strong>
                          </TableCell>
                          {data.hasComparison && (
                            <>
                              <TableCell align="right">
                                <strong>
                                  {formatCurrency(
                                    data.previous?.expensesByNature?.[nature]
                                      ?.total || 0,
                                  )}
                                </strong>
                              </TableCell>
                              <TableCell align="right"></TableCell>
                            </>
                          )}
                        </TableRow>
                        {natureData.items.map((expense) => (
                          <TableRow key={expense.LedgerID}>
                            <TableCell sx={{ pl: 4 }}>
                              {expense.LedgerName}
                            </TableCell>
                            <TableCell align="right">
                              {formatCurrency(expense.Amount)}
                            </TableCell>
                            {data.hasComparison && (
                              <>
                                <TableCell align="right">
                                  {data.previous?.expensesByNature?.[
                                    nature
                                  ]?.items?.find(
                                    (i) => i.LedgerID === expense.LedgerID,
                                  )
                                    ? formatCurrency(
                                        data.previous.expensesByNature[
                                          nature
                                        ].items.find(
                                          (i) =>
                                            i.LedgerID === expense.LedgerID,
                                        ).Amount,
                                      )
                                    : "-"}
                                </TableCell>
                                <TableCell align="right"></TableCell>
                              </>
                            )}
                          </TableRow>
                        ))}
                      </React.Fragment>
                    ),
                  )
                ) : (
                  <>
                    <TableRow>
                      <TableCell>
                        <strong>Cost of Sales</strong>
                      </TableCell>
                      <TableCell align="right">
                        <strong>
                          {formatCurrency(data.current.costOfSales)}
                        </strong>
                      </TableCell>
                      {data.hasComparison && (
                        <>
                          <TableCell align="right">
                            <strong>
                              {formatCurrency(data.previous?.costOfSales || 0)}
                            </strong>
                          </TableCell>
                          <TableCell align="right"></TableCell>
                        </>
                      )}
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>Gross Profit</TableCell>
                      <TableCell align="right">
                        {formatCurrency(data.current.grossProfit)}
                      </TableCell>
                      {data.hasComparison && (
                        <>
                          <TableCell align="right">
                            {formatCurrency(data.previous?.grossProfit || 0)}
                          </TableCell>
                          <TableCell align="right"></TableCell>
                        </>
                      )}
                    </TableRow>
                    {data.current.operatingExpenses.items.map((expense) => (
                      <TableRow key={expense.Function}>
                        <TableCell sx={{ pl: 4 }}>{expense.Function}</TableCell>
                        <TableCell align="right">
                          {formatCurrency(expense.Amount)}
                        </TableCell>
                        {data.hasComparison && (
                          <>
                            <TableCell align="right">
                              {data.previous?.operatingExpenses?.items?.find(
                                (i) => i.Function === expense.Function,
                              )
                                ? formatCurrency(
                                    data.previous.operatingExpenses.items.find(
                                      (i) => i.Function === expense.Function,
                                    ).Amount,
                                  )
                                : "-"}
                            </TableCell>
                            <TableCell align="right"></TableCell>
                          </>
                        )}
                      </TableRow>
                    ))}
                  </>
                )}

                <TableRow>
                  <TableCell>
                    <strong>Total Expenses</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(data.current.totalExpenses)}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <>
                      <TableCell align="right">
                        <strong>
                          {formatCurrency(data.previous?.totalExpenses || 0)}
                        </strong>
                      </TableCell>
                      <TableCell align="right"></TableCell>
                    </>
                  )}
                </TableRow>

                {/* Profit/Loss Sections */}
                <TableRow sx={{ bgcolor: "grey.100" }}>
                  <TableCell>
                    <strong>Profit Before Tax</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(data.current.profitBeforeTax)}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <>
                      <TableCell align="right">
                        <strong>
                          {formatCurrency(data.previous?.profitBeforeTax || 0)}
                        </strong>
                      </TableCell>
                      <TableCell align="right">
                        <Chip
                          label={`${calculateVariance(data.current.profitBeforeTax, data.previous?.profitBeforeTax || 0)}%`}
                          size="small"
                          color={getVarianceColor(
                            data.current.profitBeforeTax,
                            data.previous?.profitBeforeTax || 0,
                          )}
                        />
                      </TableCell>
                    </>
                  )}
                </TableRow>

                <TableRow>
                  <TableCell sx={{ pl: 2 }}>Income Tax Expense</TableCell>
                  <TableCell align="right">
                    {formatCurrency(data.current.taxExpense)}
                  </TableCell>
                  {data.hasComparison && (
                    <>
                      <TableCell align="right">
                        {formatCurrency(data.previous?.taxExpense || 0)}
                      </TableCell>
                      <TableCell align="right"></TableCell>
                    </>
                  )}
                </TableRow>

                <TableRow sx={{ bgcolor: "primary.lighter" }}>
                  <TableCell>
                    <strong>Net Profit for the Period</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong
                      style={{
                        color: data.current.netProfit >= 0 ? "green" : "red",
                      }}
                    >
                      {formatCurrency(data.current.netProfit)}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <>
                      <TableCell align="right">
                        <strong
                          style={{
                            color:
                              data.previous?.netProfit >= 0 ? "green" : "red",
                          }}
                        >
                          {formatCurrency(data.previous?.netProfit || 0)}
                        </strong>
                      </TableCell>
                      <TableCell align="right">
                        <Chip
                          label={`${calculateVariance(data.current.netProfit, data.previous?.netProfit || 0)}%`}
                          size="small"
                          color={getVarianceColor(
                            data.current.netProfit,
                            data.previous?.netProfit || 0,
                          )}
                        />
                      </TableCell>
                    </>
                  )}
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>

          {/* IFRS Compliance Note */}
          <Paper sx={{ p: 2, mt: 2, bgcolor: "info.lighter" }}>
            <Typography variant="caption" color="textSecondary">
              These financial statements have been prepared in accordance with
              <strong>
                {" "}
                IFRS 18 (Presentation and Disclosure in Financial Statements)
              </strong>
              . The presentation follows the{" "}
              {presentation === "nature"
                ? "nature of expense"
                : "function of expense"}{" "}
              method.
            </Typography>
          </Paper>
        </>
      )}
    </Box>
  );
};

export default ProfitLoss;
