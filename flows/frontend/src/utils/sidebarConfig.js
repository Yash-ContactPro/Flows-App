import React from "react";
import { useLocation } from "react-router-dom";
import SinchDashboardBlack from "../assets/sinch-icon-black.png";
import SinchDashboardWhite from "../assets/sinch-icon-white.png";

export const SinchDashboardIcon = ({ size = 20 }) => {
  const location = useLocation();

  // Determine if this item is active by checking the path
  const isActive = location.pathname.startsWith("/settings/sinch-dashboard");

  return React.createElement("img", {
    src: isActive ? SinchDashboardBlack : SinchDashboardWhite,
    alt: "Sinch Dashboard",
    width: size,
    height: size,
    style: { display: "inline-block" },
  });
};

/* =======================
   Sidebar Menu Config
======================= */

export const sidebarMenu = [
  {
    title: "Flows Manager",
    icon: "LayoutDashboard",
    path: "/",
  },
  {
    title: "Flows Studio",
    icon: "Workflow",
    path: "/studio",
  },
  {
    title: "Flows Tables",
    icon: "Table",
    path: "/flows-table",
  },
  {
    title: "Reports & Analytics",
    icon: "BarChart3",
    children: [
      // {
      //   title: "Analytics Dashboard",
      //   icon: "BarChart3",
      //   path: "/analytics-dashboard",
      // },
      // {
      //   title: "Reports Center",
      //   icon: "FileText",
      //   path: "/reports-center",
      // },
    ],
  },
  {
    title: "Users & Roles",
    icon: "Users",
    roles: ["super-admin", "admin"],
    children: [
      {
        title: "User Management",
        icon: "UserCog",
        path: "/users",
      },
      {
        title: "Role Management",
        icon: "ShieldUser",
        path: "/users/roles",
      },
    ],
  },
  {
    title: "Settings",
    icon: "Settings",
    roles: ["super-admin", "admin"],
    children: [
      {
        title: "Sinch Dashboard",
        path: "/settings/sinch-dashboard",
        icon: SinchDashboardIcon, // ✅ component
      },
      {
        title: "Message Templates",
        icon: "FileText",
        children: [
          {
            title: "Email Templates",
            icon: "Mail",
            children: [
              {
                title: "Welcome",
                path: "/settings/email-templates/welcome",
                icon: "MailPlus",
              },
              {
                title: "Password Update",
                path: "/settings/email-templates/password-update",
                icon: "KeyRound",
              },
            ],
          },
        ],
      },
      {
        title: "Conversation Settings",
        icon: "MessageSquare",
        children: [
          {
            title: "History Retention Policy",
            path: "/settings/conversations/retention-policy",
            icon: "Clock",
          },
          {
            title: "Storage Settings",
            path: "/settings/conversations/storage",
            icon: "HardDrive",
          },
        ],
      },
      {
        title: "Session Settings",
        path: "/settings/redis",
        icon: "Database",
      },
      {
        title: "Channel Settings",
        path: "/settings/channel-settings",
        icon: "Rss",
      },
      {
        title: "CPro Settings",
        path: "/settings/contact-pro-settings",
        icon: "Headset",
      },
      {
        title: "SMTP Settings",
        path: "/settings/smtp-settings",
        icon: "MailCheck",
      },
      {
        title: "Database Settings",
        path: "/settings/database-settings",
        icon: "Database",
        roles: ["super-admin"],
      },
      {
        title: "Site Settings",
        path: "/settings/theme",
        icon: "Palette",
      },
    ],
  },
];
