/**
 * user.model.js
 * ---------------------------------------------------
 * Purpose:
 *  - Defines the User schema and model for MongoDB
 *  - Uses roles from sys_roles
 *  - Handles password encryption and authentication methods
 *  - Supports system users, roles, and status tracking
 *
 * Best Practices:
 *  - Passwords are hashed automatically using pre-save hook
 *  - Role and status management included for access control
 *  - System-created accounts are marked for protection
 */

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createSystemModel } from "../utils/systemModelConfig.js";
/**
 * ------------------------------
 * User Schema Definition
 * ------------------------------
 */
const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
      minlength: [2, "First name must be at least 2 characters"],
      maxlength: [50, "First name cannot exceed 50 characters"],
      match: [
        /^[a-zA-Z\s'-]+$/,
        "First name can only contain letters, spaces, hyphens and apostrophes",
      ],
    },
    lastName: {
      type: String,
      trim: true,
      maxlength: [50, "Last name cannot exceed 50 characters"],
      match: [
        /^[a-zA-Z\s'-]+$/,
        "Last name can only contain letters, spaces, hyphens and apostrophes",
      ],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
      match: [
        /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
        "Please provide a valid email address",
      ],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
      select: false,
      // validate: {
      //   validator: function(v) {
      //     // Password strength: at least 1 uppercase, 1 lowercase, 1 number, 1 special char
      //     return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/.test(v);
      //   },
      //   message: 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
      // }
    },
    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Role",
      required: [true, "Role is required"],
      index: true,
    },
    status: {
      type: Number,
      default: 1,
    },
    mustChangePassword: {
      type: Boolean,
      default: true,
    },
    isSystemUser: {
      type: Boolean,
      default: false,
      immutable: true, // Prevent modification after creation
    },
    refreshTokenHash: {
      type: String,
      select: false,
    },
    refreshTokenExpiresAt: {
      type: Date,
      select: false,
    },
    // failedLoginAttempts: {
    //   type: Number,
    //   default: 0,
    //   select: false,
    // },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

/**
 * ------------------------------
 * Password Encryption Middleware
 * ------------------------------
 * - Automatically hashes password before saving
 * - Only runs if password field is modified (prevents double hashing)
 */
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});

// Virtual for full name
userSchema.virtual("fullName").get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Indexes for performance
userSchema.index({ email: 1, status: 1 });
userSchema.index({ role: 1, status: 1 });
userSchema.index({ createdAt: -1 });

/**
 * ------------------------------
 * Instance Method: matchPassword
 * ------------------------------
 * Compares entered plain-text password with hashed password
 * Returns boolean
 */
userSchema.methods.matchPassword = async function (enteredPassword) {
  console.log(this.password);
  return bcrypt.compare(enteredPassword, this.password);
};

/**
 * ------------------------------------------------
 * Static method to generate secure random password
 * ------------------------------------------------
 * Returns secured password:string
 */

userSchema.statics.generateSecurePassword = function (length = 16) {
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lowercase = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";
  const special = "@$!%*?&";
  const allChars = uppercase + lowercase + numbers + special;

  let password = "";
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];

  for (let i = 4; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }

  // Shuffle password
  return password
    .split("")
    .sort(() => Math.random() - 0.5)
    .join("");
};

const User = createSystemModel("User", userSchema);

export default User;
