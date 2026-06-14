import React from "react";
import { NavLink } from "react-router-dom";
import {
  DocumentTextIcon,
  HomeIcon,
  BookOpenIcon,
  CurrencyDollarIcon,
  ChartBarIcon,
  CalendarIcon,
  ScaleIcon,
  ClipboardDocumentListIcon,
  ArrowPathIcon,
  ViewColumnsIcon,
  DocumentDuplicateIcon,
  BuildingOfficeIcon,
} from "@heroicons/react/24/outline";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: HomeIcon },
  {
    name: "Company Settings",
    href: "/company-settings",
    icon: BuildingOfficeIcon,
  },
  { name: "Group Hierarchy", href: "/group-hierarchy", icon: ViewColumnsIcon },
  { name: "Voucher Entry", href: "/voucher-entry", icon: CurrencyDollarIcon },
  {
    name: "Voucher Types",
    href: "/voucher-types",
    icon: DocumentDuplicateIcon,
  },
  {
    name: "Transactions",
    href: "/transactions",
    icon: ClipboardDocumentListIcon,
  },
  { name: "Trial Balance", href: "/trial-balance", icon: ChartBarIcon },
  {
    name: "Ledger Statement",
    href: "/ledger-statement",
    icon: DocumentTextIcon,
  },
];

function Sidebar() {
  return (
    <div className="w-64 bg-white shadow-lg">
      <div className="flex items-center justify-center h-16 bg-indigo-600">
        <h1 className="text-white text-xl font-bold">Accounting System</h1>
      </div>
      <nav className="mt-5 px-2 ">
        {navigation.map((item) => (
          <NavLink
            key={item.name}
            to={item.href}
            className={({ isActive }) =>
              `group flex items-center px-2 py-2 text-sm font-medium rounded-md mb-1 ${isActive ? "bg-indigo-100 text-indigo-900" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`
            }
          >
            <item.icon
              className="mr-3 h-5 w-5 flex-shrink-0"
              aria-hidden="true"
            />
            {item.name}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default Sidebar;
