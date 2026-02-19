import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { LogOut, ChevronDown } from "lucide-react";
import avatarUrl from "../../assets/user.png";
import { useAuth } from "../../context/AuthContext";
import ConfirmDialog from "../common/ConfirmDialog/ConfirmDialog";

export default function UserAccountMenu() {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [logoutPopupOpen, setLogoutPopupOpen] = useState(false);
  const menuRef = useRef(null);


  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    setLogoutPopupOpen(false);
  };

  if (!user) return null;

  return (
    <div ref={menuRef} className="relative">
      {/* Trigger */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="h-10 px-3 flex items-center gap-3 rounded-md bg-black hover:bg-neutral-900 transition-colors hover:cursor-pointer"
      >
        <div className="relative">
          <img
            src={avatarUrl}
            alt="User avatar"
            className="h-8 w-8 rounded-full border border-white object-cover"
          />
          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-black"></span>
        </div>

        <span className="text-sm font-semibold text-neutral-200 whitespace-nowrap">
          {user.fullName?.replace(/\b\w/g, (c) => c.toUpperCase())}
        </span>

        <ChevronDown
          className={`h-4 w-4 text-neutral-400 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <ConfirmDialog
        isOpen={logoutPopupOpen}
        title="Confirm Logout"
        confirmText="Logout"
        message="Are you sure you want to logout?"
        cancelText="Cancel"
        variant="warning"
        onConfirm={handleLogout}
        onCancel={() => setLogoutPopupOpen(false)}
      />

      {isOpen && (
        <div style={{zIndex: 100}} className="absolute right-0 mt-2 w-72 rounded-lg border border-neutral-800 bg-black shadow-2xl animate-dropdown">
          {/* User Info */}
          <div className="px-4 py-3 border-b border-neutral-800">
            <Link
              to="/profile"
              className="block text-sm text-neutral-100 hover:bg-neutral-800 px-2 py-1 rounded"
            >
              {user.fullName.replace(/\b\w/g, (c) => c.toUpperCase())}
              <p className="text-xs text-neutral-400 truncate">
                {user.email}
              </p>
            </Link>
          </div>

          {/* Actions */}
          <div className="py-1">
            <button
              onClick={() => setLogoutPopupOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-neutral-200 hover:bg-neutral-900"
            >
              <LogOut className="h-4 w-4 text-neutral-400" />
              Logout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
