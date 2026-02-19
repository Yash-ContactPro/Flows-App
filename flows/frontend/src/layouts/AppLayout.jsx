import React, { useEffect } from "react";
import Header from "../components/global/Header.jsx";
import Sidebar from "../components/global/Sidebar.jsx";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Login from "../pages/Login.jsx";
import { ToastContainer } from "react-toastify";
import 'react-toastify/dist/ReactToastify.css';

const AppLayout = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // 1. Forced Redirect Logic
  useEffect(() => {
    // Check if user exists and must change password
    if (user && user.mustChangePassword) {
      // Only navigate if they aren't already on the update-password page
      if (location.pathname !== "/update-password") {
        navigate("/update-password", { replace: true });
      }
    }
  }, [user, location.pathname, navigate]);

  // 2. Sidebar visibility logic
  const hideSidebarRoutes = ["/update-password"];
  const shouldHideSidebar = hideSidebarRoutes.includes(location.pathname);

  // If no user is logged in, show Login view
  if (!user) {
    return (
      <>
        <Header />
        <div className="layout">
          <Login />
        </div>
        <ToastContainer />
      </>
    );
  }

  return (
    <>
      <Header />
      <div className={`layout ${shouldHideSidebar ? "no-sidebar" : ""}`}>
        {/* Only show Sidebar if NOT on update-password and user doesn't need to reset */}
        {!shouldHideSidebar && <Sidebar />}

        <main className="content">
          <Outlet />
        </main>
      </div>
      <ToastContainer />
    </>
  );
};

export default AppLayout;