import { createBrowserRouter } from "react-router-dom";

import AppLayout from "../layouts/AppLayout";
import Flows from "../pages/Flows";
import UserManagement from "../pages/UserManagement";
// import FlowsTable from "../pages/FlowsTable";
import FlowsTablesPage from "../pages/FlowsTablesPage";
import Reports from "../pages/Reports";
import Settings from "../pages/Settings";
import AdminRoute from "../components/wrapper/AdminRoute";
import Profile from "../pages/Profile";
import UserAccessRights from "../pages/settings/UserAccessRights";
import SessionSettings from "../pages/settings/redis/SessionSettings";
import ThemeSettings from "../pages/settings/ThemeSettings";
import WelcomeMessageSettings from "../pages/settings/message/WelcomeMessageSettings";
import NoResponseMessageSettings from "../pages/settings/message/NoResponseMessageSettings";
import ClosingMessageSettings from "../pages/settings/message/ClosingMessageSettings";
import SmtpSettings from "../pages/settings/SmtpSettings";
import ConversationHistoryRetentionPolicy from "../pages/settings/conversation/ConversationHistoryRetentionPolicy";
import ConversationStorageSettings from "../pages/settings/conversation/ConversationStorageSettings";
import UpdatePassword from "../pages/UpdatePassword";
import WelcomeMessageEmailSettings from "../pages/settings/email/WelcomeMessageEmailSettings";
import PasswordUpdateEmail from "../pages/settings/email/PasswordUpdateEmail";
import FlowsStudio from "../pages/FlowsStudio";
import RoleManagement from "../pages/RoleManagement";
import ContactproSettings from "../pages/settings/ContactproSettings";
import ChannelSettings from "../pages/settings/ChannelSettings";
import SinchDashboard from "../pages/settings/SinchDashboard";
import DatabaseSettings from "../pages/settings/DatabaseSettings";
import AnalyticsDashboard from "../pages/reports/AnalyticsDashboard";
import ReportsDashboard from "../pages/reports/ReportsDashboard";
import ConversationDetails from "../pages/ConversationDetails";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <Flows />,
      },
      {
        path: "/users",
        element: (
          <AdminRoute>
            <UserManagement />
          </AdminRoute>
        ),
      },
      {
        path: "/users/roles",
        element: (
          <AdminRoute>
            <RoleManagement />
          </AdminRoute>
        ),
      },
      {
        path: "/roles",
        element: (
          <AdminRoute>
            <RoleManagement />
          </AdminRoute>
        ),
      },
      {
        path: "/update-password",
        element: <UpdatePassword />,
      },
      {
        path: "/studio/:flowID?",
        element: <FlowsStudio />,
      },
      {
        path: "/conversation/:identifier",
        element: <ConversationDetails />,
      },

      {
        path: "/flows-table",
        element: <FlowsTablesPage />,
      },
      {
        path: "/analytics-dashboard",
        element: <AnalyticsDashboard />,
      },
      {
        path: "/reports-center",
        element: <ReportsDashboard />,
      },
      {
        path: "/settings",
        element: <Settings />,
      },
      {
        path: "/settings/user-access-rights",
        element: <UserAccessRights />,
      },
      {
        path: "/settings/smtp-settings",
        element: <SmtpSettings />,
      },
      {
        path: "/settings/database-settings",
        element: <DatabaseSettings />,
      },
      {
        path: "/settings/channel-settings",
        element: <ChannelSettings />,
      },
      {
        path: "/settings/sinch-dashboard",
        element: <SinchDashboard />,
      },
      {
        path: "/settings/contact-pro-settings",
        element: <ContactproSettings />,
      },
      {
        path: "/settings/redis",
        element: <SessionSettings />,
      },
      {
        path: "/settings/theme",
        element: <ThemeSettings />,
      },
      {
        path: "/settings/email-templates/welcome",
        element: <WelcomeMessageEmailSettings />,
      },
      {
        path: "/settings/email-templates/password-update",
        element: <PasswordUpdateEmail />,
      },
      {
        path: "/settings/messages/welcome",
        element: <WelcomeMessageSettings />,
      },
      {
        path: "/settings/messages/no-response",
        element: <NoResponseMessageSettings />,
      },
      {
        path: "/settings/messages/closing",
        element: <ClosingMessageSettings />,
      },
      {
        path: "/settings/conversations/retention-policy",
        element: <ConversationHistoryRetentionPolicy />,
      },
      {
        path: "/settings/conversations/storage",
        element: <ConversationStorageSettings />,
      },
      {
        path: "/profile",
        element: <Profile />,
      },
    ],
  },
]);

export default router;
