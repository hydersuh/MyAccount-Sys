import React from "react";
import { useAuth } from "../context/AuthContext";
import {
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";

function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="bg-white shadow-sm">
      <div className="px-4 py-3 flex justify-between items-center">
        <div className="flex-1">
          <h2 className="text-xl font-semibold text-gray-800">
            Welcome, {user?.fullName}
          </h2>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <UserCircleIcon className="h-8 w-8 text-gray-500" />
            <span className="text-sm text-gray-700">{user?.username}</span>
          </div>
          <button
            onClick={logout}
            className="flex items-center space-x-1 text-red-600 hover:text-red-800"
          >
            <ArrowRightOnRectangleIcon className="h-5 w-5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
