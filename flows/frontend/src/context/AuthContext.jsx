import React, { createContext, useContext, useEffect, useState } from "react";
import API from "../utils/api";
import { initAuthStorageGuard } from "../utils/authStorageGuard";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const res = await API.get("/users/me", {
          withCredentials: true,
        });
        setUser(res.data.user);
      } catch (err) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    fetchCurrentUser();


  }, []);



  const SECRET_KEY = 73;
  const encodeValue = (v) => {
    const str = JSON.stringify(v);
    let encoded = "";
    for (let i = 0; i < str.length; i++) {
      encoded += String.fromCharCode(str.charCodeAt(i) ^ SECRET_KEY);
    }
    return btoa(encoded);
  };

  const login = async ({ email, password }) => {
    try {
      const res = await API.post(
        "/users/login",
        { email, password },
        { withCredentials: true }
      );
      const userRole = res.data.user.role?.name;
      const encryptedRole = encodeValue(userRole);
      localStorage.setItem("xx-max-bit", encryptedRole);
      setUser(res.data.user);

      return res.data;
    } catch (err) {
      throw err.response?.data?.message || "Login failed";
    }
  };

  const logout = async () => {
    try {
      await API.post(
        "/users/logout",
        {},
        {
          withCredentials: true,
        }
      );
      localStorage.removeItem("xx-max-bit");
      localStorage.removeItem("auth-tokens");
      localStorage.removeItem("user");
      setUser(null);
    } catch (err) {
      console.error("Logout error:", err);
      setUser(null);
    }
  };

  

  const updateUser = (updatedFields) => {
    setUser((prev) => ({
      ...prev,
      ...updatedFields,
    }));
  };

  const isAuthenticated = () => {
    return !!user;
  };

  const value = {
    user,
    setUser,
    loading,
    login,
    logout,
    updateUser,
    isAuthenticated,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
};

export default AuthContext;
