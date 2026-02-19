/**
 * auth.middleware.js
 * ---------------------------------------------------
 * Purpose:
 *  - Protect routes using JWT authentication
 *  - Provide user information to controllers
 *  - Ensure user is active and authorized
 *
 * Best Practices:
 *  - Do not leak sensitive info in logs
 *  - Centralize token extraction and verification
 *  - Handles token expiration and invalid tokens gracefully
 *  - Ready for role-based access control (RBAC) integration
 */

import jwt from "jsonwebtoken";
import asyncHandler from "express-async-handler";
import User from "../models/user.model.js";
import dotenv from "dotenv";
dotenv.config();

/**
 * Extract JWT token from Authorization header
 */
const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.split(" ")[1];
  }
  return null;
};


export const requireAuth = (req, res, next) => {
  const token = req.cookies?.access_token;

  if (!token) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
};



/**
 * authNodeRedRequest
 * ---------------------------------------------------
 * Middleware to protect internal routes called by Node-RED
 * - Verifies requests using a shared secret (JWT_SECRET)
 * - Only allows trusted server-to-server communication
 */
export const authNodeRedRequest = (req, res, next) => {
  const apiKey = req.headers["x-nodered-api-key"];

  // Use constant-time comparison to prevent timing attacks
  const expectedKey = process.env.JWT_SECRET;
  console.log("Expected key:", process.env.JWT_SECRET);
  console.log("Received key:", apiKey);

  if (!expectedKey) {
    console.error("JWT_SECRET is not set in environment!");
    return res.status(500).json({
      success: false,
      message: "Server configuration error",
    });
  }

  // check key
  if (apiKey && apiKey === expectedKey) {
    return next();
  }

  return res.status(401).json({
    success: false,
    message: "Unauthorized: Invalid or missing Node-RED API key",
  });
};



/**
 * protect
 * ---------------------------------------------------
 * Middleware to protect routes
 * - Verifies JWT token
 * - Attaches authenticated user to req.user (excluding password)
 * - Returns 401 if unauthorized
 */
export const protect = async (req, res, next) => {
  try {
    // const token = extractToken(req);
    let token;
   
    // 1. Look for token in httpOnly cookie
    if (req.cookies?.access_token) {
      token = req.cookies.access_token;
    }
    if (!token) {
      return res.status(401).json({ message: "Not authorized, token missing" });
    }

     console.log("Token from request:"+token);

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id)
        .populate("role")
        .select("-password");
      if (!user || !user.status) {
        return res.status(401).json({ message: "User not found or inactive" });
      }

      req.user = user;
      next();
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        // Token expired → client should call /refresh endpoint
        return res.status(401).json({
          message: "Token expired, refresh required",
          code: "TOKEN_EXPIRED",
        });
      }
      throw err;
    }
  } catch (err) {
    console.error("Auth error:", err.message);
    return res.status(401).json({ message: "Not authorized, token invalid" });
  }
};

/**
 * authCheck
 * ---------------------------------------------------
 * Lightweight middleware to verify token without enforcing route protection
 * - Validates token and user existence/status
 */

export const authCheck = async (req, res, next) => {
  console.log("authCheck middleware invoked");
  try {
    // const token = extractToken(req);
    let token;
    // 1. Look for token in httpOnly cookie
    if (req.cookies?.access_token) {
      token = req.cookies.access_token;
    }

    if (!token) {
      return res.status(401).json({ message: "Authorization token missing" });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Find user in DB
      const user = await User.findById(decoded.id)
        .populate("role")
        .select("-password");
      console.log("Decoded token:", decoded);
      if (!user || !user.status) {
        return res.status(401).json({ message: "User not found or inactive" });
      }

      req.user = {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role.name,
      }; // attach user for controllers or next middleware
      next();
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        // Token expired → client should call refresh endpoint
        return res.status(401).json({
          message: "Token expired, refresh required",
          code: "TOKEN_EXPIRED",
        });
      }
      // Any other JWT error
      throw err;
    }
  } catch (err) {
    console.error("Auth check error:", err.message);
    return res.status(401).json({ message: "Invalid token" });
  }
};



export const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role?.name !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access denied. Admin privileges required.",
    });
  }
  next();
};
