import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import {
  Box,
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Button,
} from "@mui/material";
import {
  Menu as MenuIcon,
  Close as CloseIcon,
  PictureAsPdf as PdfIcon,
  Print as PrintIcon,
} from "@mui/icons-material";
import IFRSSidebar from "./IFRSSidebar";

const IFRSLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = () => {
    // Implement PDF export
    console.log("Export to PDF");
  };

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <IFRSSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <Box sx={{ flexGrow: 1, display: "flex", flexDirection: "column" }}>
        <AppBar
          position="sticky"
          color="default"
          elevation={1}
          sx={{ zIndex: 1200 }}
        >
          <Toolbar>
            <IconButton
              edge="start"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              sx={{ mr: 2 }}
            >
              {sidebarOpen ? <CloseIcon /> : <MenuIcon />}
            </IconButton>

            <Typography variant="h6" sx={{ flexGrow: 1 }}>
              IFRS Financial Reporting System
            </Typography>

            <Button
              startIcon={<PrintIcon />}
              onClick={handlePrint}
              sx={{ mr: 1 }}
            >
              Print
            </Button>
            <Button
              startIcon={<PdfIcon />}
              onClick={handleExportPDF}
              color="primary"
            >
              Export PDF
            </Button>
          </Toolbar>
        </AppBar>

        <Box sx={{ flexGrow: 1, overflow: "auto" }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
};

export default IFRSLayout;
