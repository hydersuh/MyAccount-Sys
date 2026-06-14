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
  ToggleButton,
  ToggleButtonGroup,
  FormControlLabel,
  Switch,
} from "@mui/material";
import {
  Download as DownloadIcon,
  AccountBalanceWallet as WalletIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
} from "@mui/icons-material";
import { DatePicker } from "@mui/x-date-pickers";
import { format } from "date-fns";

const CashFlow = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [financialYears, setFinancialYears] = useState([]);
  const [selectedFY, setSelectedFY] = useState("");
  const [method, setMethod] = useState("indirect");
  const [compareWithPrevious, setCompareWithPrevious] = useState(false);
  const [dateRangeType, setDateRangeType] = useState("fy");
  const [customDateRange, setCustomDateRange] = useState({
    startDate: null,
    endDate: null,
  });

  useEffect(() => {
    fetchFinancialYears();
  }, []);

  useEffect(() => {
    if (selectedFY || (customDateRange.startDate && customDateRange.endDate)) {
      fetchData();
    }
  }, [selectedFY, method, compareWithPrevious, customDateRange, dateRangeType]);

  const fetchFinancialYears = async () => {
    try {
      const response = await axios.get("/api/financial-years-list");
      setFinancialYears(response.data);
      if (response.data.length > 0) {
        setSelectedFY(response.data[0].FYID);
      }
    } catch (error) {
      console.error("Error:", error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      let url = "/api/ifrs/cash-flow?";
      if (dateRangeType === "fy" && selectedFY) {
        url += `fyid=${selectedFY}&`;
      } else if (
        dateRangeType === "custom" &&
        customDateRange.startDate &&
        customDateRange.endDate
      ) {
        url += `startDate=${format(customDateRange.startDate, "yyyy-MM-dd")}&endDate=${format(customDateRange.endDate, "yyyy-MM-dd")}&`;
      }
      url += `method=${method}&compareWithPrevious=${compareWithPrevious}`;

      const response = await axios.get(url);
      setData(response.data);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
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
      <Paper
        elevation={0}
        sx={{ p: 3, mb: 3, bgcolor: "#ed6c02", color: "white" }}
      >
        <Typography variant="h4" gutterBottom>
          Statement of Cash Flows
        </Typography>
        <Typography variant="subtitle1">
          IAS 7 Compliant |{" "}
          {method === "direct" ? "Direct Method" : "Indirect Method"}
        </Typography>
      </Paper>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={2}>
            <ToggleButtonGroup
              value={dateRangeType}
              exclusive
              onChange={(e, val) => val && setDateRangeType(val)}
              size="small"
            >
              <ToggleButton value="fy">FY</ToggleButton>
              <ToggleButton value="custom">Custom</ToggleButton>
            </ToggleButtonGroup>
          </Grid>

          {dateRangeType === "fy" ? (
            <Grid item xs={12} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Financial Year</InputLabel>
                <Select
                  value={selectedFY}
                  onChange={(e) => setSelectedFY(e.target.value)}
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
              <InputLabel>Method</InputLabel>
              <Select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                <MenuItem value="indirect">Indirect Method</MenuItem>
                <MenuItem value="direct">Direct Method</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} md={2}>
            <FormControlLabel
              control={
                <Switch
                  checked={compareWithPrevious}
                  onChange={(e) => setCompareWithPrevious(e.target.checked)}
                />
              }
              label="Compare"
            />
          </Grid>

          <Grid item xs={12} md={2}>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              size="small"
            >
              Export
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {data && (
        <>
          <Grid container spacing={3} sx={{ mb: 3 }}>
            <Grid item xs={12} md={4}>
              <Card>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Opening Cash Balance
                  </Typography>
                  <Typography variant="h5">
                    {formatCurrency(
                      data.current.cashAndCashEquivalents.opening,
                    )}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={4}>
              <Card>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Net Cash Flow
                  </Typography>
                  <Typography
                    variant="h5"
                    color={
                      data.current.netCashFlow >= 0
                        ? "success.main"
                        : "error.main"
                    }
                  >
                    {formatCurrency(data.current.netCashFlow)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={4}>
              <Card>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Closing Cash Balance
                  </Typography>
                  <Typography variant="h5">
                    {formatCurrency(
                      data.current.cashAndCashEquivalents.closing,
                    )}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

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
                    <TableCell align="right">
                      <strong>Previous Period</strong>
                    </TableCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                <TableRow sx={{ bgcolor: "#e3f2fd" }}>
                  <TableCell colSpan={data.hasComparison ? 3 : 2}>
                    <strong>A. CASH FLOWS FROM OPERATING ACTIVITIES</strong>
                  </TableCell>
                </TableRow>

                {method === "indirect" ? (
                  <>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>Profit before tax</TableCell>
                      <TableCell align="right">
                        {formatCurrency(data.current.profitBeforeTax)}
                      </TableCell>
                      {data.hasComparison && (
                        <TableCell align="right">
                          {formatCurrency(data.previous?.profitBeforeTax || 0)}
                        </TableCell>
                      )}
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>Adjustments for:</TableCell>
                      <TableCell align="right"></TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 6 }}>
                        Depreciation and amortization
                      </TableCell>
                      <TableCell align="right">
                        {formatCurrency(
                          data.current.adjustments?.depreciation || 0,
                        )}
                      </TableCell>
                      {data.hasComparison && (
                        <TableCell align="right">
                          {formatCurrency(
                            data.previous?.adjustments?.depreciation || 0,
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>
                        Operating profit before working capital changes
                      </TableCell>
                      <TableCell align="right">
                        {formatCurrency(
                          data.current.cashGeneratedFromOperations -
                            (data.current.workingCapitalChanges?.net || 0),
                        )}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>
                        Working capital changes:
                      </TableCell>
                      <TableCell align="right"></TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 6 }}>
                        (Increase)/decrease in receivables
                      </TableCell>
                      <TableCell align="right">
                        {formatCurrency(
                          data.current.workingCapitalChanges?.receivable || 0,
                        )}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 6 }}>
                        (Increase)/decrease in inventory
                      </TableCell>
                      <TableCell align="right">
                        {formatCurrency(
                          data.current.workingCapitalChanges?.inventory || 0,
                        )}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 6 }}>
                        Increase/(decrease) in payables
                      </TableCell>
                      <TableCell align="right">
                        {formatCurrency(
                          data.current.workingCapitalChanges?.payable || 0,
                        )}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>
                        Cash generated from operations
                      </TableCell>
                      <TableCell align="right">
                        <strong>
                          {formatCurrency(
                            data.current.cashGeneratedFromOperations,
                          )}
                        </strong>
                      </TableCell>
                    </TableRow>
                  </>
                ) : (
                  <>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>
                        Receipts from customers
                      </TableCell>
                      <TableCell align="right">
                        {formatCurrency(
                          data.current.operatingActivities
                            ?.receiptsFromCustomers || 0,
                        )}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>
                        Payments to suppliers
                      </TableCell>
                      <TableCell align="right">
                        (
                        {formatCurrency(
                          data.current.operatingActivities
                            ?.paymentsToSuppliers || 0,
                        )}
                        )
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>
                        Payments to employees
                      </TableCell>
                      <TableCell align="right">
                        (
                        {formatCurrency(
                          data.current.operatingActivities
                            ?.paymentsToEmployees || 0,
                        )}
                        )
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ pl: 4 }}>
                        <strong>Net cash from operating activities</strong>
                      </TableCell>
                      <TableCell align="right">
                        <strong>
                          {formatCurrency(
                            data.current.operatingActivities?.netCash || 0,
                          )}
                        </strong>
                      </TableCell>
                    </TableRow>
                  </>
                )}

                <TableRow sx={{ bgcolor: "#e8f5e9" }}>
                  <TableCell>
                    <strong>Net Cash from Operating Activities</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(
                        data.current.netCashFromOperatingActivities ||
                          data.current.operatingActivities?.netCash ||
                          0,
                      )}
                    </strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(
                          data.previous?.netCashFromOperatingActivities || 0,
                        )}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>

                <TableRow sx={{ bgcolor: "#fff3e0" }}>
                  <TableCell colSpan={data.hasComparison ? 3 : 2}>
                    <strong>B. CASH FLOWS FROM INVESTING ACTIVITIES</strong>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell sx={{ pl: 4 }}>
                    Purchase of property, plant & equipment
                  </TableCell>
                  <TableCell align="right">
                    (
                    {formatCurrency(
                      data.current.investingActivities
                        ?.purchaseOfPropertyPlantEquipment || 0,
                    )}
                    )
                  </TableCell>
                </TableRow>
                <TableRow sx={{ bgcolor: "#fff3e0" }}>
                  <TableCell>
                    <strong>Net Cash used in Investing Activities</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(
                        data.current.investingActivities?.netCash || 0,
                      )}
                    </strong>
                  </TableCell>
                </TableRow>

                <TableRow sx={{ bgcolor: "#f3e5f5" }}>
                  <TableCell colSpan={data.hasComparison ? 3 : 2}>
                    <strong>C. CASH FLOWS FROM FINANCING ACTIVITIES</strong>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell sx={{ pl: 4 }}>Proceeds from borrowings</TableCell>
                  <TableCell align="right">
                    {formatCurrency(
                      data.current.financingActivities?.proceedsFromLoans || 0,
                    )}
                  </TableCell>
                </TableRow>
                <TableRow sx={{ bgcolor: "#f3e5f5" }}>
                  <TableCell>
                    <strong>Net Cash from Financing Activities</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(
                        data.current.financingActivities?.netCash || 0,
                      )}
                    </strong>
                  </TableCell>
                </TableRow>

                <TableRow sx={{ bgcolor: "#e0e0e0" }}>
                  <TableCell>
                    <strong>NET INCREASE/(DECREASE) IN CASH</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>{formatCurrency(data.current.netCashFlow)}</strong>
                  </TableCell>
                  {data.hasComparison && (
                    <TableCell align="right">
                      <strong>
                        {formatCurrency(data.previous?.netCashFlow || 0)}
                      </strong>
                    </TableCell>
                  )}
                </TableRow>
                <TableRow>
                  <TableCell>
                    Cash and cash equivalents at beginning of period
                  </TableCell>
                  <TableCell align="right">
                    {formatCurrency(
                      data.current.cashAndCashEquivalents.opening,
                    )}
                  </TableCell>
                </TableRow>
                <TableRow sx={{ bgcolor: "#e0e0e0" }}>
                  <TableCell>
                    <strong>Cash and cash equivalents at end of period</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>
                      {formatCurrency(
                        data.current.cashAndCashEquivalents.closing,
                      )}
                    </strong>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Box>
  );
};

export default CashFlow;
