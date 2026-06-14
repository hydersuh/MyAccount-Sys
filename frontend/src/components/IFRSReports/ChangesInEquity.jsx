import React, { useState, useEffect } from "react";
import { Box, Paper, Typography, CircularProgress } from "@mui/material";
import axios from "axios";

const ChangesInEquity = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await axios.get("/api/ifrs/changes-in-equity?fyid=1");
      setData(response.data);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading)
    return (
      <Box display="flex" justifyContent="center" p={5}>
        <CircularProgress />
      </Box>
    );

  return (
    <Box p={3}>
      <Paper sx={{ p: 3, bgcolor: "#9c27b0", color: "white" }}>
        <Typography variant="h4">Statement of Changes in Equity</Typography>
        <Typography variant="subtitle1">
          IAS 1 - Reconciliation of equity movements
        </Typography>
      </Paper>
      <Paper sx={{ p: 3, mt: 3 }}>
        <Typography>
          Statement of Changes in Equity component - Coming soon
        </Typography>
      </Paper>
    </Box>
  );
};

export default ChangesInEquity;
