import React from "react";
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  CardActionArea,
  Button,
  Container,
  Divider,
} from "@mui/material";
import {
  TrendingUp as ProfitLossIcon,
  AccountBalance as BalanceSheetIcon,
  AccountBalanceWallet as CashFlowIcon,
  Equalizer as EquityIcon,
  Description as NotesIcon,
  Calculate as RatiosIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";

const IFRSDashboard = () => {
  const navigate = useNavigate();

  const reports = [
    {
      title: "Statement of Profit or Loss",
      description:
        "IFRS 18 - Income statement with presentation by nature or function",
      icon: <ProfitLossIcon sx={{ fontSize: 48, color: "#1976d2" }} />,
      path: "/ifrs/profit-loss",
      color: "#1976d2",
    },
    {
      title: "Statement of Financial Position",
      description: "Balance sheet with current/non-current classification",
      icon: <BalanceSheetIcon sx={{ fontSize: 48, color: "#2e7d32" }} />,
      path: "/ifrs/balance-sheet",
      color: "#2e7d32",
    },
    {
      title: "Statement of Cash Flows",
      description: "IAS 7 - Direct or indirect method presentation",
      icon: <CashFlowIcon sx={{ fontSize: 48, color: "#ed6c02" }} />,
      path: "/ifrs/cash-flow",
      color: "#ed6c02",
    },
    {
      title: "Statement of Changes in Equity",
      description: "IAS 1 - Reconciliation of equity movements",
      icon: <EquityIcon sx={{ fontSize: 48, color: "#9c27b0" }} />,
      path: "/ifrs/changes-equity",
      color: "#9c27b0",
    },
    {
      title: "Notes to Financial Statements",
      description: "Complete IFRS disclosures and accounting policies",
      icon: <NotesIcon sx={{ fontSize: 48, color: "#d32f2f" }} />,
      path: "/ifrs/notes",
      color: "#d32f2f",
    },
    {
      title: "Financial Ratios",
      description: "Key performance indicators and ratio analysis",
      icon: <RatiosIcon sx={{ fontSize: 48, color: "#5e35b1" }} />,
      path: "/ifrs/ratios",
      color: "#5e35b1",
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      {/* Header */}
      <Paper
        elevation={0}
        sx={{
          p: 4,
          mb: 4,
          background: "linear-gradient(135deg, #1a237e 0%, #0d47a1 100%)",
          color: "white",
          borderRadius: 2,
        }}
      >
        <Typography variant="h3" gutterBottom>
          IFRS Financial Reporting
        </Typography>
        <Typography variant="h6" sx={{ opacity: 0.9 }}>
          Complete suite of IFRS 18 compliant financial statements
        </Typography>
        <Typography variant="body2" sx={{ mt: 2, opacity: 0.8 }}>
          International Financial Reporting Standards | Prepared in accordance
          with IFRS 18, IAS 1, IAS 7
        </Typography>
      </Paper>

      {/* Report Cards */}
      <Grid container spacing={3}>
        {reports.map((report) => (
          <Grid item xs={12} sm={6} md={4} key={report.title}>
            <Card
              sx={{
                height: "100%",
                transition: "transform 0.2s, box-shadow 0.2s",
                "&:hover": {
                  transform: "translateY(-4px)",
                  boxShadow: 6,
                },
              }}
            >
              <CardActionArea
                onClick={() => navigate(report.path)}
                sx={{ height: "100%" }}
              >
                <CardContent sx={{ textAlign: "center", py: 4 }}>
                  <Box sx={{ mb: 2 }}>{report.icon}</Box>
                  <Typography
                    variant="h5"
                    gutterBottom
                    sx={{ color: report.color }}
                  >
                    {report.title}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    {report.description}
                  </Typography>
                  <Divider sx={{ my: 2 }} />
                  <Button
                    variant="outlined"
                    size="small"
                    sx={{ mt: 1 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(report.path);
                    }}
                  >
                    Generate Report
                  </Button>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* IFRS Compliance Banner */}
      <Paper sx={{ p: 3, mt: 4, bgcolor: "#e3f2fd" }}>
        <Typography variant="h6" gutterBottom color="primary">
          IFRS 18 Key Changes
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Typography variant="body2">
              <strong>• New categories:</strong> Operating, Investing, Financing
              (P&L)
            </Typography>
            <Typography variant="body2">
              <strong>• Management-defined performance measures:</strong>{" "}
              Required disclosure
            </Typography>
            <Typography variant="body2">
              <strong>• Enhanced aggregation/disaggregation:</strong> More
              detailed line items
            </Typography>
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="body2">
              <strong>• Operating profit subtotal:</strong> Mandatory in P&L
            </Typography>
            <Typography variant="body2">
              <strong>• Classification by nature or function:</strong> Choice
              preserved
            </Typography>
            <Typography variant="body2">
              <strong>• Comprehensive notes:</strong> Expanded disclosure
              requirements
            </Typography>
          </Grid>
        </Grid>
      </Paper>
    </Container>
  );
};

export default IFRSDashboard;
