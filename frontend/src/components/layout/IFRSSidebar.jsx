import React, { useState } from "react";
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Divider,
  IconButton,
  Box,
  Typography,
  Collapse,
  Avatar,
  Chip,
  Tooltip,
} from "@mui/material";
import {
  ChevronLeft as ChevronLeftIcon,
  Dashboard as DashboardIcon,
  TrendingUp as ProfitLossIcon,
  AccountBalance as BalanceSheetIcon,
  AccountBalanceWallet as CashFlowIcon,
  Equalizer as EquityIcon,
  Description as NotesIcon,
  Calculate as RatiosIcon,
  MenuBook as StandardsIcon,
  ExpandLess,
  ExpandMore,
  School as IFRSIcon,
  TrendingDown as TrendingDownIcon,
} from "@mui/icons-material";
import { useNavigate, useLocation } from "react-router-dom";

const drawerWidth = 280;

const IFRSSidebar = ({ open, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [openStandards, setOpenStandards] = useState(false);

  const menuItems = {
    main: [
      { text: "Dashboard", icon: <DashboardIcon />, path: "/ifrs" },
      {
        text: "Profit & Loss",
        icon: <ProfitLossIcon />,
        path: "/ifrs/profit-loss",
      },
      {
        text: "Balance Sheet",
        icon: <BalanceSheetIcon />,
        path: "/ifrs/balance-sheet",
      },
      { text: "Cash Flow", icon: <CashFlowIcon />, path: "/ifrs/cash-flow" },
      {
        text: "Changes in Equity",
        icon: <EquityIcon />,
        path: "/ifrs/changes-equity",
      },
      { text: "Notes to Financials", icon: <NotesIcon />, path: "/ifrs/notes" },
      { text: "Financial Ratios", icon: <RatiosIcon />, path: "/ifrs/ratios" },
    ],
    standards: [
      {
        text: "IFRS 18",
        description: "Presentation & Disclosure",
        path: "/ifrs/standards/ifrs18",
      },
      {
        text: "IAS 1",
        description: "Presentation of FS",
        path: "/ifrs/standards/ias1",
      },
      {
        text: "IAS 7",
        description: "Statement of Cash Flows",
        path: "/ifrs/standards/ias7",
      },
      {
        text: "IAS 8",
        description: "Accounting Policies",
        path: "/ifrs/standards/ias8",
      },
    ],
  };

  const handleNavigation = (path) => {
    navigate(path);
    if (onClose) onClose();
  };

  const isActive = (path) => location.pathname === path;

  const drawerContent = (
    <>
      <Toolbar sx={{ justifyContent: "space-between" }}>
        <Box display="flex" alignItems="center" gap={1}>
          <Avatar sx={{ bgcolor: "#1a237e", width: 40, height: 40 }}>
            <IFRSIcon />
          </Avatar>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: "bold" }}>
              IFRS Reports
            </Typography>
            <Typography variant="caption" color="textSecondary">
              Financial Reporting Suite
            </Typography>
          </Box>
        </Box>
        <IconButton onClick={onClose}>
          <ChevronLeftIcon />
        </IconButton>
      </Toolbar>
      <Divider />

      <Box sx={{ px: 2, py: 1 }}>
        <Chip
          label="IFRS 18 Compliant"
          size="small"
          color="primary"
          sx={{ width: "100%", mb: 1 }}
        />
        <Chip
          label="Year End: Dec 31"
          size="small"
          variant="outlined"
          sx={{ width: "100%" }}
        />
      </Box>
      <Divider />

      <List>
        {menuItems.main.map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton
              onClick={() => handleNavigation(item.path)}
              selected={isActive(item.path)}
              sx={{
                "&.Mui-selected": {
                  bgcolor: "primary.light",
                  color: "primary.contrastText",
                  "&:hover": { bgcolor: "primary.main" },
                },
              }}
            >
              <ListItemIcon
                sx={{ color: isActive(item.path) ? "white" : "inherit" }}
              >
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.text} />
              {item.text === "Profit & Loss" && (
                <Tooltip title="IFRS 18 allows both nature & function presentation">
                  <TrendingDownIcon fontSize="small" sx={{ opacity: 0.7 }} />
                </Tooltip>
              )}
            </ListItemButton>
          </ListItem>
        ))}

        <Divider sx={{ my: 1 }} />

        <ListItemButton onClick={() => setOpenStandards(!openStandards)}>
          <ListItemIcon>
            <StandardsIcon />
          </ListItemIcon>
          <ListItemText primary="Accounting Standards" />
          {openStandards ? <ExpandLess /> : <ExpandMore />}
        </ListItemButton>

        <Collapse in={openStandards} timeout="auto" unmountOnExit>
          <List component="div" disablePadding>
            {menuItems.standards.map((standard) => (
              <ListItemButton
                key={standard.text}
                sx={{ pl: 4 }}
                onClick={() => handleNavigation(standard.path)}
                selected={isActive(standard.path)}
              >
                <ListItemText
                  primary={standard.text}
                  secondary={standard.description}
                  primaryTypographyProps={{ variant: "body2" }}
                  secondaryTypographyProps={{ variant: "caption" }}
                />
              </ListItemButton>
            ))}
          </List>
        </Collapse>
      </List>

      <Divider />

      {/* IFRS Compliance Footer */}
      <Box sx={{ p: 2, mt: "auto", bgcolor: "#f5f5f5" }}>
        <Typography variant="caption" color="textSecondary" display="block">
          Prepared in accordance with
        </Typography>
        <Typography variant="body2" fontWeight="bold">
          International Financial Reporting Standards
        </Typography>
        <Typography variant="caption" color="textSecondary">
          IFRS 18 • IAS 1 • IAS 7 • IAS 8
        </Typography>
      </Box>
    </>
  );

  return (
    <Drawer
      variant="persistent"
      open={open}
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        "& .MuiDrawer-paper": {
          width: drawerWidth,
          boxSizing: "border-box",
          position: "relative",
          height: "100vh",
        },
      }}
    >
      {drawerContent}
    </Drawer>
  );
};

export default IFRSSidebar;
