// controllers/user.controller.js
/**
 * User Controller
 * ---------------------------------------------------
 * Purpose:
 *  - Handle all user-related operations: CRUD, login, token management
 *  - Secure password handling, refresh token rotation, and JWT access
 *  - Robust validation and role-based authorization
 */

import crypto from "crypto";
import User from "../models/user.model.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import dotenv from "dotenv";
import Role from "../models/role.model.js";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import smtpConfigurationModel from "../models/smtpConfiguration.model.js";
import Template from "../models/template.model.js";
import EmailTemplate from "../models/email-templates.model.js";
import nodemailer from "nodemailer";
import ThemeSetting from "../models/themeSetting.model.js";
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Generate JWT Access Token (short-lived)
 * @param {Object} user - Mongoose User document
 * @returns {string} JWT token (expires in 15 minutes)
 */

export const generateAccessToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role?.name || user.role || "restricted-user",
      mustChangePassword: user.mustChangePassword,
      jti: uuidv4(),
    },
    JWT_SECRET, // shared secret
    {
      // issuer: "https://manage.flows.contactpro.me",
      expiresIn: "7d",
    },
  );
};

/**
 * Generate a cryptographically secure Refresh Token (long-lived)
 * @returns {string} Random 128-character hex string
 */
export const generateRefreshToken = () => {
  return crypto.randomBytes(64).toString("hex");
};

/**
 * Get all users
 */
export const getUsers = async (req, res) => {
  try {
    const users = await User.find()
      .populate("role", "name")
      .select("-password -refreshTokenHash");

    res.json({ data: users });
  } catch (err) {
    console.error("Get users error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * Get user by email
 */

export const getUserByEmail = async (req, res) => {
  const { email } = req.params; // Fixed: correct param name

  if (!email) {
    return res.status(400).json({
      success: false,
      message: "Email Address is required",
    });
  }

  try {
    const user = await User.findOne({ email })
      .populate("role")
      .select("-password -refreshTokenHash");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Consistent response format
    res.status(200).json({
      success: true,
      user: {
        email: user.email,
        role: user.role?.name || user.role || "user",
        // include any other safe fields
      },
    });
  } catch (err) {
    console.error("Get user by name error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * Create a new user
 * @access Protected (Admin)
 */

export const createUser = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      password,
      autoGeneratePassword,
      role: roleName,
      status,
    } = req.body;

    // ------------------------------
    // Input validation
    // ------------------------------
    if (
      !firstName ||
      typeof firstName !== "string" ||
      firstName.trim() === ""
    ) {
      return res
        .status(400)
        .json({ message: "Firstname is required and must be a string" });
    }

    if (!email || typeof email !== "string") {
      return res
        .status(400)
        .json({ message: "Email is required and must be a string" });
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    if (password && password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    if (!roleName || typeof roleName !== "string") {
      return res
        .status(400)
        .json({ message: "Role is required and must be a string" });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "A user with this email already exists",
      });
    }

    // Validate role
    const role = await Role.findOne({ name: roleName });
    if (!role) {
      return res.status(400).json({
        success: false,
        message: `Role '${roleName}' not found`,
      });
    }

    // Generate password if autoGeneratePassword is true
    let finalPassword = password;
    let generatedPassword = null;

    if (autoGeneratePassword) {
      generatedPassword = User.generateSecurePassword(16);
      finalPassword = generatedPassword;

      console.log(`Auto-generated password for user ${email}`);
    }

    // Create user
    const user = await User.create([
      {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.toLowerCase().trim(),
        password: finalPassword,
        role: role._id,
        status: status || 1,
        mustChangePassword: true,
      },
    ]);

    // Populate role for response
    await user[0].populate("role");
    const userWelcomeMailTemplate = {
      templateKey: "welcome",
      to: user[0].email,
      firstName: user[0].firstName,
      lastName: user[0].lastName,
      password: finalPassword,
      passwordAutoGenerated: autoGeneratePassword ? true : false
    };

    sendEmail(userWelcomeMailTemplate);

    const response = {
      success: true,
      message: "User created successfully",
      user: {
        id: user[0]._id,
        firstName: user[0].firstName,
        lastName: user[0].lastName,
        fullName: user[0].fullName,
        email: user[0].email,
        role: user[0].role,
        status: user[0].status,
      },
    };

    // Include generated password in response (only when auto-generated)
    // if (generatedPassword) {
    //   response.generatedPassword = generatedPassword;
    //   response.message =
    //     "User created successfully. Please save the generated password securely.";
    // }

    return res.status(201).json(response);
  } catch (err) {
    console.error("Create user error", {
      error: err.message,
      stack: err.stack,
    });

    // Handle specific errors
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already exists",
      });
    }

    if (err.name === "ValidationError") {
      const errors = Object.values(err.errors).map((e) => ({
        field: e.path,
        message: e.message,
      }));

      return res.status(400).json({
        success: false,
        message: errors[0]?.message || "Validation failed",
        errors,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create user. Please try again later.",
    });
  }
};

// ------------------------------
// Get SMTP transporter from DB
// ------------------------------
const getSMTPTransporter = async () => {
  try {
    // Fetch the active SMTP configuration
    const config = await smtpConfigurationModel
      .findOne({ isActive: true })
      .select("+smtpPassword"); // include password explicitly

    if (!config) {
      console.error(
        "SMTP configuration not found or inactive. Email not sent.",
      );
      return null;
    }

    const transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpEncryption === "ssl", // true for SSL (465)
      auth: {
        user: config.smtpUsername,
        pass: config.smtpPassword,
      },
    });

    return { transporter, config };
  } catch (err) {
    console.error("Failed to fetch/create SMTP transporter:", err);
    return null;
  }
};

// ------------------------------
// Send Welcome Email
// ------------------------------

export const sendEmail = async ({
  templateKey,
  to,
  firstName,
  lastName,
  password,
  passwordAutoGenerated
}) => {
  const smtpData = await getSMTPTransporter();
  if (!smtpData) return false;

  const { transporter, config } = smtpData;

  try {
    // -----------------------------
    // Fetch email template from DB
    // -----------------------------
    const template = await EmailTemplate.findOne({ key: templateKey });
    const { SITE_NAME, SUPPORT_EMAIL } = await ThemeSetting.findOne({});
    if (!template) {
      console.error("Email template not found");
      return false;
    }

    // -----------------------------
    // Replace placeholders
    // -----------------------------
    let htmlContent = template.body;
    const tempPassword = passwordAutoGenerated ? `${password} (auto-generated)` : password;
    const replacements = {
      "{{USER_NAME}}": `${firstName} ${lastName}`,
      "{{TEMP_PASSWORD}}": tempPassword,
      "{{LOGIN_URL}}": process.env.LOGIN_URL || "https://manage.flows.contactpro.me/",
      "{{SUPPORT_EMAIL}}": SUPPORT_EMAIL || "support@example.com",
      "{{SITE_NAME}}": SITE_NAME || "Flows",
      "{{USER_EMAIL}}": to,
    };

    for (const key in replacements) {
      htmlContent = htmlContent.replaceAll(key, replacements[key]);
    }

    // Optional: convert line breaks (\n) to <br>
    htmlContent = htmlContent.replace(/\n/g, "<br>");

    // -----------------------------
    // Send email
    // -----------------------------
    const mailOptions = {
      from: `"${config.fromName}" <${config.fromEmail}>`,
      to,
      subject: template.subject.replace("{{SITE_NAME}}", SITE_NAME || "Flows"),
      html: htmlContent,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("Email sent:", info.messageId);
    return true;
  } catch (err) {
    console.error("Failed to send email:", err);
    return false;
  }
};

/**
 * User login
 * @route POST /users/login
 * @access Public
 */
export const loginUser = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  try {
    // Find user by email
    const user = await User.findOne({ email })
      .select("+password")
      .populate("role", "name");

    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    // Check if user is active
    if (user.status !== 1) {
      return res.status(403).json({
        message: "Your account has been deactivated. Contact admin.",
      });
    }

    // Verify password using instance method
    const isMatch = await user.matchPassword(password);

    if (!isMatch)
      return res.status(401).json({ message: "Invalid credentials" });

    // Generate tokens
    const token = generateAccessToken(user);

    // res.cookie("access_token", token, {
    //   httpOnly: true,
    //   secure: false,
    //   sameSite: "lax",
    //   // domain: ".flows.contactpro.me",
    //   maxAge: 7 * 24 * 60 * 60 * 1000,
    //   path: "/",
    // });
    const NODE_ENV = process.env.NODE_ENV;
    res.cookie("access_token", token, {
      httpOnly: true,
      secure: NODE_ENV == 'development' ? false : true,
      sameSite: NODE_ENV === "staging" || NODE_ENV === "production" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
      ...(NODE_ENV === "staging" && {
  domain: ".flows.contactpro.me",
}),
    });

    const refreshToken = generateRefreshToken();

    // Hash the refresh token before storing in DB
    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    user.refreshTokenHash = refreshTokenHash;
    user.refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    await user.save();

    // Set HTTP-only refresh token cookie
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: NODE_ENV == 'development' ? false : true,
      sameSite: NODE_ENV === "staging" || NODE_ENV === "production" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
      ...(NODE_ENV === "staging" && {
  domain: ".flows.contactpro.me",
}),
    });



    if (!user.mustChangePassword) {
      res.cookie("approved_access_token", token, {
      httpOnly: true,
      secure: NODE_ENV == 'development' ? false : true,
      sameSite: NODE_ENV === "staging" || NODE_ENV === "production" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
      ...(NODE_ENV === "staging" && {
  domain: ".flows.contactpro.me",
}),
    });
    }
    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * User logout
 * @route POST /users/logout
 * @access Public
 */

export const logoutUser = (req, res) => {
  const NODE_ENV = process.env.NODE_ENV;
  res.clearCookie("access_token", {
      httpOnly: true,
      secure: NODE_ENV == 'development' ? false : true,
      sameSite: NODE_ENV === "staging" || NODE_ENV === "production" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
      ...(NODE_ENV === "staging" && {
  domain: ".flows.contactpro.me",
}),
    });

  res.clearCookie("approved_access_token", {
      httpOnly: true,
      secure: NODE_ENV == 'development' ? false : true,
      sameSite: NODE_ENV === "staging" || NODE_ENV === "production" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
      ...(NODE_ENV === "staging" && {
  domain: ".flows.contactpro.me",
}),
    });

  res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: NODE_ENV == 'development' ? false : true,
      sameSite: NODE_ENV === "staging" || NODE_ENV === "production" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
      ...(NODE_ENV === "staging" && {
  domain: ".flows.contactpro.me",
}),
    });

  // res.clearCookie("access_token", {
  //   httpOnly: true,
  //   secure: false,
  //   sameSite: "lax",
  //   // domain: '.flows.contactpro.me',
  //   path: "/",
  // });

  // res.clearCookie("refreshToken", {
  //   httpOnly: true,
  //   secure: false,
  //   sameSite: "lax",
  //   // domain: ".flows.contactpro.me",
  //   maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  // });

  return res.status(200).json({ message: "User logged out successfully" });
};

/**
 * Refresh Access Token using refresh token
 * @route POST /users/refresh
 * @access Public (requires HTTP-only cookie)
 */
export const refreshAccessToken = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken)
      return res.status(401).json({ message: "No refresh token provided" });

    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    // Find user with valid refresh token
    const user = await User.findOne({
      refreshTokenHash,
      refreshTokenExpiresAt: { $gt: new Date() },
    }).populate("role");
    if (!user)
      return res
        .status(403)
        .json({ message: "Invalid or expired refresh token" });

    // ------------------------------
    // ROTATE REFRESH TOKEN
    // ------------------------------
    const newRefreshToken = crypto.randomBytes(64).toString("hex");
    user.refreshTokenHash = crypto
      .createHash("sha256")
      .update(newRefreshToken)
      .digest("hex");
    user.refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await user.save();

    // Set rotated token in HTTP-only cookie
    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      domain: ".flows.contactpro.me",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    // Generate new short-lived access token
    // 🍪 NEW ACCESS TOKEN COOKIE
    const accessToken = generateAccessToken(user);

    res.cookie("access_token", accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      domain: ".flows.contactpro.me",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 2 minutes
      path: "/",
    });

    return res.status(200).json({ message: "Token refreshed" });
  } catch (err) {
    console.error("Refresh token error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * Get current user info
 * @access Protected
 */
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate("role", "name")
      .select("-password");

    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({ success: true, user });
  } catch (err) {
    console.error("GetMe error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * Toggle user activation status
 * @access Protected (Admin)
 */
export const toggleUserStatus = async (req, res) => {
  const { id } = req.params;

  try {
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.status = user.status === 1 ? 0 : 1;
    await user.save();

    res.json({
      success: true,
      message: `User has been ${
        user.status === 1 ? "activated" : "deactivated"
      }`,
      user,
    });
  } catch (err) {
    console.error("Toggle status error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * Delete a user
 * @access Protected (Admin/SuperAdmin)
 */
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUser = req.user;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    if (currentUser.id === id) {
      return res
        .status(403)
        .json({ message: "You cannot delete your own account" });
    }

    const userToDelete = await User.findById(id).populate("role");
    if (!userToDelete)
      return res.status(404).json({ message: "User not found" });

    if (userToDelete.isSystemUser || userToDelete.role.name === "super-admin") {
      return res
        .status(403)
        .json({ message: "Cannot delete system/super-admin accounts" });
    }
    console.log("Current user role:", currentUser);
    if (!["super-admin", "admin"].includes(currentUser.role.name)) {
      return res
        .status(403)
        .json({ message: "Not authorized to delete users" });
    }

    await userToDelete.deleteOne();
    res
      .status(200)
      .json({ message: "User deleted successfully", deletedUserId: id });
  } catch (err) {
    console.error("Delete user error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * Update user details
 * @access Protected (Admin or self)
 */

/**
 * Update user details
 * @route PUT /api/users/:id
 * @access Protected (Admin or self)
 */
export const updateUser = async (req, res) => {
  const { id } = req.params;
  const {
    firstName,
    lastName,
    email,
    password,
    autoGeneratePassword,
    role: roleName,
    status,
  } = req.body;

  try {
    // Find user with password field (needed for password validation)
    const user = await User.findById(id)
      .select("+password")
      .populate("role", "name");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Prevent modification of system users (unless by another system user)
    if (user.isSystemUser && !req.user?.isSystemUser) {
      return res.status(403).json({
        success: false,
        message: "System users cannot be modified",
      });
    }

    // Update basic fields
    if (firstName !== undefined) {
      user.firstName = firstName.trim();
    }

    if (lastName !== undefined) {
      user.lastName = lastName.trim();
    }

    // Update email
    if (email !== undefined && email !== user.email) {
      const normalizedEmail = email.toLowerCase().trim();

      // Check if new email already exists
      const existingUser = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: id },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email already exists",
        });
      }

      user.email = normalizedEmail;
    }

    // Update role
    if (roleName !== undefined && roleName.trim() !== "") {
      const role = await Role.findOne({ name: roleName });

      if (!role) {
        return res.status(400).json({
          success: false,
          message: `Role '${roleName}' not found`,
        });
      }

      user.role = role._id;
    }

    // Update password
    let newPassword = null;

    if (autoGeneratePassword) {
      newPassword = User.generateSecurePassword(16);
      user.password = newPassword;

      console.log(`Password auto-generated for user ${user.email}`, {
        userId: user._id,
      });

      // // Send password email
      // sendPasswordEmail({
      //   email: user.email,
      //   firstName: user.firstName,
      //   lastName: user.lastName,
      //   newPassword
      // }).catch(err => {
      //   console.error('Failed to send password email', {
      //     email: user.email,
      //     error: err.message
      //   });
      // });
    } else if (password && password.trim() !== "") {
      user.password = password.trim();

      console.log(`Password manually updated for user ${user.email}`, {
        userId: user._id,
      });
    }

    // Update status
    if (status !== undefined) {
      user.status = status;
    }

    // Save user
    await user.save();

    // Populate role for response
    await user.populate("role");

    console.log(`User updated successfully`, {
      userId: user._id,
      email: user.email,
    });

    const response = {
      success: true,
      message: "User updated successfully",
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        email: user.email,
        role: user.role.name,
        status: user.status,
      },
    };

    // Include generated password in response
    if (newPassword) {
      response.generatedPassword = newPassword;
      response.message =
        "User updated successfully. Please save the generated password securely.";
    }

    return res.status(200).json(response);
  } catch (err) {
    console.error("Update user error", {
      userId: id,
      error: err.message,
      stack: err.stack,
    });

    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already exists",
      });
    }

    if (err.name === "ValidationError") {
      const errors = Object.values(err.errors).map((e) => ({
        field: e.path,
        message: e.message,
      }));

      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update user. Please try again later.",
    });
  }
};

/**
 * Check authentication (used with authCheck middleware)
 * @access Protected
 */
export const checkAuth = (req, res) => {
  res.status(200).json({
    message: "Authenticated",
    user: req.user,
  });
};

/**
 * Update user password after first login on flow manager app
 * @access Protected
 */
export const updatePassword = async (req, res) => {
  const userId = req.user.id;
  const { currentPassword, newPassword } = req.body;

  try {
    // 1. Fetch user with password and status flags
    const user = await User.findById(userId)
      .select("+password email firstName lastName mustChangePassword role")
      .populate("role");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // 2. Initial input validation
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        message: "Both current and new passwords are required",
      });
    }

    // 3. Verify current password
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        message: "The current password you entered is incorrect",
      });
    }

    // 4. Password length validation
    if (newPassword.length < 6) {
      return res.status(400).json({
        message: "New password must be at least 6 characters",
      });
    }

    // 5. Prevent reuse of same password
    if (currentPassword === newPassword) {
      return res.status(400).json({
        message: "New password cannot be the same as your current password",
      });
    }

    // 6. Update and Save (Middleware in User model usually hashing)
    user.password = newPassword;
    user.mustChangePassword = false;
    await user.save();

    const token = generateAccessToken(user);

    res.cookie("approved_access_token", token, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      domain: ".flows.contactpro.me",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });
    const userPasswordUpdateTemplate = {
      templateKey: "password-update",
      to: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      password: newPassword,
      passwordAutoGenerated: false
    };
    console.log(user);
    sendEmail(userPasswordUpdateTemplate);
    return res.status(200).json({
      success: true,
      message: "Password updated successfully",
      mustChangePassword: user.mustChangePassword,
    });
  } catch (err) {
    console.error("Update password error:", err);
    return res
      .status(500)
      .json({
        message: "An internal server error occurred",
        mustChangePassword: true,
      });
  }
};

export const updateProfile = async (req, res) => {
  const userId = req.user.id;
  const { email, firstName, lastName, currentPassword, newPassword } = req.body;

  try {
    // ⚠️ password must be explicitly selected
    const user = await User.findById(userId).select("+password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // ------------------------------
    // Update email (optional)
    // ------------------------------
    if (email !== undefined) {
      if (typeof email !== "string" || email.trim() === "") {
        return res.status(400).json({ message: "Email cannot be empty" });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ message: "Invalid email format" });
      }

      user.email = email.trim();
    }

    // ------------------------------
    // Update firstname and astname
    // ------------------------------
    if (firstName !== undefined) {
      if (typeof firstName !== "string" || firstName.trim() === "") {
        return res.status(400).json({ message: "First name must be string." });
      }

      user.firstName = firstName.trim();
    }

    if (lastName !== undefined) {
      user.lastName = lastName.trim();
    }

    // ------------------------------
    // Update password (secure)
    // ------------------------------
    if (currentPassword || newPassword) {
      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          message: "Both current and new passwords are required",
        });
      }

      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({
          message: "Current password is incorrect",
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({
          message: "New password must be at least 6 characters",
        });
      }

      user.password = newPassword; // hashed by pre-save hook
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: user._id,
        email: user.email,
      },
    });
  } catch (err) {
    console.error("Update profile error:", err);

    if (err.code === 11000) {
      return res.status(400).json({ message: "Email already exists" });
    }

    res.status(500).json({ message: "Failed to update profile" });
  }
};
