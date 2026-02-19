import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { hasAnyRole } from "../../utils/accessControl";
import { useLocation } from "react-router-dom";
import API from "../../utils/api";

const AdminRoute = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const navigate = useNavigate();
  const hasCheckedRef = useRef(false);

  const PAGE_ALLOWED_ROLES = ["admin", "super-admin"];

  useEffect(() => {
    if (hasCheckedRef.current) return;
    hasCheckedRef.current = true;

    const checkAuth = async () => {
      try {
        const response = await API.get("/users/authCheck", {
          withCredentials: true,
        });
        console.log("AdminRoute authCheck response:", response);

        const user = response.data.user;

        if (hasAnyRole(user, PAGE_ALLOWED_ROLES)) {
          setIsAuthorized(true);
        } else {
          // toast.error("You are not authorized to access this page");
          navigate("/", { replace: true });
        }
      } catch (error) {
        console.log(error);
        toast.error("Authentication failed. Please login again.");
        navigate("/", { replace: true });
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        Loading...
      </div>
    );
  }

  if (!isAuthorized) return null;

  return children;
};

export default AdminRoute;
