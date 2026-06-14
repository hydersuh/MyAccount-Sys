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
  FormControlLabel,
  Switch,
  Alert,
} from "@mui/material";
import {
  Download as DownloadIcon,
  Compare as CompareIcon,
  AccountBalance as AccountBalanceIcon,
  Visibility as VisibilityIcon,
} from "@mui/icons-material";
import { DatePicker } from "@mui/x-date-pickers";
import { format } from "date-fns";

const BalanceSheet = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [financialYears, setFinancialYears] = useState([]);
  const [selectedFY, setSelectedFY] = useState("");
  const [asOnDate, setAsOnDate] = useState(null);
  const [dateType, setDateType] = useState("fy");
  const [compareWithPrevious, setCompareWithPrevious] = useState(false);

  useEffect(() => {
    fetchFinancialYears();
  }, []);

  useEffect(() => {
    if (selectedFY || asOnDate) {
      fetchData();
    }
  }, [selectedFY, asOnDate, compareWithPrevious, dateType]);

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
      let url = "/api/ifrs/balance-sheet?";
      if (dateType === "fy" && selectedFY) {
        url += `fyid=${selectedFY}&`;
      } else if (dateType === "custom" && asOnDate) {
        url += `asOnDate=${format(asOnDate, "yyyy-MM-dd")}&`;
      }
      url += `compareWithPrevious=${compareWithPrevious}`;

      const response = await axios.get(url);
      setData(response.data);
    } catch (error) {
      console.error("Error fetching balance sheet:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      let url = "/api/ifrs/export/balance-sheet?";
      if (dateType === "fy" && selectedFY) {
        url += `fyid=${selectedFY}&`;
      } else if (dateType === "custom" && asOnDate) {
        url += `asOnDate=${format(asOnDate, "yyyy-MM-dd")}&`;
      }
      url += "format=csv";
      window.open(url, "_blank");
    } catch (error) {
      console.error("Error exporting:", error);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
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
        sx={{ p: 3, mb: 3, bgcolor: "#2e7d32", color: "white" }}
      >
        <Typography variant="h4" gutterBottom>
          Statement of Financial Position
        </Typography>
        <Typography variant="subtitle1">
          IFRS 18 Compliant | Current/Non-current Classification
        </Typography>
      </Paper>

      {/* Filters */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Date Type</InputLabel>
              <Select
                value={dateType}
                onChange={(e) => setDateType(e.target.value)}
                label="Date Type"
              >
                <MenuItem value="fy">End of Financial Year</MenuItem>
                <MenuItem value="custom">Custom Date</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {dateType === "fy" ? (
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
            <Grid item xs={12} md={3}>
              <DatePicker
                label="As On Date"
                value={asOnDate}
                onChange={(date) => setAsOnDate(date)}
                slotProps={{ textField: { size: "small", fullWidth: true } }}
              />
            </Grid>
          )}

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
          {/* Balance Check Alert */}
          {!data.isBalanced && (
            <Alert severity="warning" sx={{ mb: 3 }}>
              The balance sheet is not balanced. Total Assets (
              {formatCurrency(data.current.assets.total)}) does not equal Total
              Liabilities & Equity (
              {formatCurrency(data.current.totalLiabilitiesAndEquity)}).
              Difference:{" "}
              {formatCurrency(
                Math.abs(
                  data.current.assets.total -
                    data.current.totalLiabilitiesAndEquity,
                ),
              )}
            </Alert>
          )}

          {/* Summary Cards */}
          <Grid container spacing={3} sx={{ mb: 3 }}>
            <Grid item xs={12} md={4}>
              <Card sx={{ bgcolor: "#e3f2fd" }}>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Total Assets
                  </Typography>
                  <Typography variant="h4" color="primary">
                    {formatCurrency(data.current.assets.total)}
                  </Typography>
                  <Typography variant="caption">
                    Current: {formatCurrency(data.current.assets.current.total)}{" "}
                    | Non-current:{" "}
                    {formatCurrency(data.current.assets.nonCurrent.total)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={4}>
              <Card sx={{ bgcolor: "#fff3e0" }}>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Total Liabilities
                  </Typography>
                  <Typography variant="h4" color="warning.main">
                    {formatCurrency(data.current.liabilities.total)}
                  </Typography>
                  <Typography variant="caption">
                    Current:{" "}
                    {formatCurrency(data.current.liabilities.current.total)} |
                    Non-current:{" "}
                    {formatCurrency(data.current.liabilities.nonCurrent.total)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={4}>
              <Card sx={{ bgcolor: "#e8f5e9" }}>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Total Equity
                  </Typography>
                  <Typography variant="h4" color="success.main">
                    {formatCurrency(data.current.equity.total)}
                  </Typography>
                  <Typography variant="caption">
                    Share Capital & Reserves
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Assets Table */}
          <TableContainer component={Paper} sx={{ mb: 3 }}>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "#e3f2fd" }}>
                  <TableCell colSpan={data.hasComparison ? 4 : 2}>
                    <Typography variant="h6">ASSETS</Typography>
                  </TableCell>
                </TableRow>
                <TableRow sx={{ bgcolor: "grey.100" }}>
                  <TableCell>
                    <strong>Particulars</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>Amount (Current)</strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>Amount (Previous)</strong>
                    </TableCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {/* Non-Current Assets */}
                <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                  <TableCell>
                    <strong>Non-Current Assets</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(data.current.assets.nonCurrent.total)}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(
                          data.previous?.assets.nonCurrent.total || 0,
                        )}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>
                {data.current.assets.nonCurrent.items.map((item) => (
                  <TableRow key={item.LedgerID}>
                    <TableCell sx={{ pl: 4 }}>{item.LedgerName}</TableCell>
                    <TableCell align="right">
                      {formatCurrency(item.closingBalance)}
                    </TableCell>
                    {data.hasComparison && (
                      <TableCell align="right">
                        {data.previous?.assets.nonCurrent.items.find(
                          (i) => i.LedgerID === item.LedgerID,
                        )
                          ? formatCurrency(
                              data.previous.assets.nonCurrent.items.find(
                                (i) => i.LedgerID === item.LedgerID,
                              ).closingBalance,
                            )
                          : "-"}
                      </TableCell>
                    )}
                  </TableRow>
                ))}

                {/* Current Assets */}
                <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                  <TableCell>
                    <strong>Current Assets</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(data.current.assets.current.total)}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(
                          data.previous?.assets.current.total || 0,
                        )}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>
                {data.current.assets.current.items.map((item) => (
                  <TableRow key={item.LedgerID}>
                    <TableCell sx={{ pl: 4 }}>{item.LedgerName}</TableCell>
                    <TableCell align="right">
                      {formatCurrency(item.closingBalance)}
                    </TableCell>
                    {data.hasComparison && (
                      <TableCell align="right">
                        {data.previous?.assets.current.items.find(
                          (i) => i.LedgerID === item.LedgerID,
                        )
                          ? formatCurrency(
                              data.previous.assets.current.items.find(
                                (i) => i.LedgerID === item.LedgerID,
                              ).closingBalance,
                            )
                          : "-"}
                      </TableCell>
                    )}
                  </TableRow>
                ))}

                <TableRow sx={{ bgcolor: "#e3f2fd" }}>
                  <TableCell>
                    <strong>Total Assets</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>{formatCurrency(data.current.assets.total)}</strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(data.previous?.assets.total || 0)}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>

          {/* Liabilities Table */}
          <TableContainer component={Paper} sx={{ mb: 3 }}>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "#fff3e0" }}>
                  <TableCell colSpan={data.hasComparison ? 4 : 2}>
                    <Typography variant="h6">LIABILITIES</Typography>
                  </TableCell>
                </TableRow>
                <TableRow sx={{ bgcolor: "grey.100" }}>
                  <TableCell>
                    <strong>Particulars</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>Amount (Current)</strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>Amount (Previous)</strong>
                    </TableCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {/* Non-Current Liabilities */}
                <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                  <TableCell>
                    <strong>Non-Current Liabilities</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(
                        data.current.liabilities.nonCurrent.total,
                      )}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(
                          data.previous?.liabilities.nonCurrent.total || 0,
                        )}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>
                {data.current.liabilities.nonCurrent.items.map((item) => (
                  <TableRow key={item.LedgerID}>
                    <TableCell sx={{ pl: 4 }}>{item.LedgerName}</TableCell>
                    <TableCell align="right">
                      {formatCurrency(item.closingBalance)}
                    </TableCell>
                    {data.hasComparison && (
                      <TableCell align="right">
                        {data.previous?.liabilities.nonCurrent.items.find(
                          (i) => i.LedgerID === item.LedgerID,
                        )
                          ? formatCurrency(
                              data.previous.liabilities.nonCurrent.items.find(
                                (i) => i.LedgerID === item.LedgerID,
                              ).closingBalance,
                            )
                          : "-"}
                      </TableCell>
                    )}
                  </TableRow>
                ))}

                {/* Current Liabilities */}
                <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                  <TableCell>
                    <strong>Current Liabilities</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(data.current.liabilities.current.total)}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(
                          data.previous?.liabilities.current.total || 0,
                        )}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>
                {data.current.liabilities.current.items.map((item) => (
                  <TableRow key={item.LedgerID}>
                    <TableCell sx={{ pl: 4 }}>{item.LedgerName}</TableCell>
                    <TableCell align="right">
                      {formatCurrency(item.closingBalance)}
                    </TableCell>
                    {data.hasComparison && (
                      <TableCell align="right">
                        {data.previous?.liabilities.current.items.find(
                          (i) => i.LedgerID === item.LedgerID,
                        )
                          ? formatCurrency(
                              data.previous.liabilities.current.items.find(
                                (i) => i.LedgerID === item.LedgerID,
                              ).closingBalance,
                            )
                          : "-"}
                      </TableCell>
                    )}
                  </TableRow>
                ))}

                <TableRow sx={{ bgcolor: "#fff3e0" }}>
                  <TableCell>
                    <strong>Total Liabilities</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(data.current.liabilities.total)}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(data.previous?.liabilities.total || 0)}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>

          {/* Equity Table */}
          <TableContainer component={Paper} sx={{ mb: 3 }}>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "#e8f5e9" }}>
                  <TableCell colSpan={data.hasComparison ? 4 : 2}>
                    <Typography variant="h6">EQUITY</Typography>
                  </TableCell>
                </TableRow>
                <TableRow sx={{ bgcolor: "grey.100" }}>
                  <TableCell>
                    <strong>Particulars</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>Amount (Current)</strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>Amount (Previous)</strong>
                    </TableCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {data.current.equity.items.map((item) => (
                  <TableRow key={item.LedgerID}>
                    <TableCell>{item.LedgerName}</TableCell>
                    <TableCell align="right">
                      {formatCurrency(item.closingBalance)}
                    </TableCell>
                    {data.hasComparison && (
                      <TableCell align="right">
                        {data.previous?.equity.items.find(
                          (i) => i.LedgerID === item.LedgerID,
                        )
                          ? formatCurrency(
                              data.previous.equity.items.find(
                                (i) => i.LedgerID === item.LedgerID,
                              ).closingBalance,
                            )
                          : "-"}
                      </TableCell>
                    )}
                  </TableRow>
                ))}

                <TableRow sx={{ bgcolor: "#e8f5e9" }}>
                  <TableCell>
                    <strong>Total Equity</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>{formatCurrency(data.current.equity.total)}</strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(data.previous?.equity.total || 0)}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>

          {/* Total Section */}
          <Paper sx={{ p: 2, bgcolor: "#f5f5f5" }}>
            <Grid container justifyContent="space-between">
              <Typography variant="h6">Total Liabilities & Equity</Typography>
              <Typography variant="h6">
                {formatCurrency(data.current.totalLiabilitiesAndEquity)}
              </Typography>
            </Grid>
          </Paper>
        </>
      )}
    </Box>
  );
};

export default BalanceSheet;
