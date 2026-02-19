/**
 * user.routes.js
 * ---------------------------------------------------
 * Purpose:
 *  - Define user-related API routes
 *  - Supports CRUD operations, authentication, and profile endpoints
 */

import express from "express";
import {
  getUsers,
  createUser,
  deleteUser,
  loginUser,
  getMe,
  toggleUserStatus,
  updateUser,
  checkAuth,
  refreshAccessToken,
  updateProfile,
  logoutUser,
  getUserByEmail,
  updatePassword,
} from "../controllers/user.controller.js";

import { authCheck, protect,authNodeRedRequest } from "../middlewares/auth.middleware.js";

const userRouter = express.Router();

/**
 * =========================
 * AUTH ROUTES
 * =========================
 */

/**
 * @route   POST /api/users/login
 * @desc    Authenticate user and issue JWT
 * @access  Public
 */
userRouter.post("/login", loginUser);

/**
 * @route   POST /api/users/logout
 * @desc    Logout the user
 * @access  Public
 */
userRouter.post("/logout", protect, logoutUser);

/**
 * @route   POST /api/users/refresh-token
 * @desc    Issue a new access token using refresh token
 * @access  Public
 * Notes:
 *  - Reads refresh token from HTTP-only cookie
 *  - Rotates refresh token on every request
 *  - Returns a new JWT access token
 */
userRouter.post("/refresh-token", refreshAccessToken);

/**
 * @route   GET /api/users/authCheck
 * @desc    Check user authentication,existence and token validity
 * @access  Protected
 * Notes:
 *  - Runs authCheck middleware first
 *  - checkAuth controller returns user info if valid
 */
userRouter.get("/authCheck", authCheck, checkAuth);


/**
 * =========================
 * USER CRUD ROUTES
 * =========================
 */

/**
 * @route   GET /api/users
 * @desc    Get all users
 * @access  Protected (Admin/Authorized only)
 */
userRouter.get("/", protect, getUsers);

/**
 * @route   GET /api/users/by-email/:email
 * @desc    Get user by email
 */
userRouter.get('/by-email/:email',authNodeRedRequest, getUserByEmail);

/**
 * @route   POST /api/users
 * @desc    Create a new user
 * @access  Protected (Admin only)
 */
userRouter.post("/", protect, createUser);

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete a user by ID
 * @access  Protected (Admin only)
 * Notes:
 *  - deleteUser controller handles checks like system user or super-admin
 */
userRouter.delete("/:id", protect, deleteUser);

/**
 * @route   GET /api/users/me
 * @desc    Get the currently authenticated user's info
 * @access  Protected
 */
userRouter.get("/me", protect, getMe);

/**
 * @route   PUT /api/users/:id/toggle-status
 * @desc    Activate or deactivate a user
 * @access  Protected (Admin only)
 */
userRouter.put("/:id/toggle-status", protect, toggleUserStatus);

/**
 * @route   PUT /api/users/:id/update
 * @desc    Update user details
 * @access  Protected (Admin or user themselves)
 */
userRouter.put("/:id/update", protect, updateUser);


/**
 * @route   PUT /api/users/:id/update-password
 * @desc    Update user password
 * @access  Protected
 */
userRouter.put("/update-password", protect,updatePassword );

// =========================
// PROFILE ROUTE
// =========================
/**
 * @route   PUT /api/users/profile
 * @desc    Update current user's email and password
 * @access  Protected
 */
userRouter.put("/profile", protect, updateProfile);

export default userRouter;
