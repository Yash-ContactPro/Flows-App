/**
 * seedSuperAdmin.js
 * Version: 1.0.0
 * ---------------------------------------------------
 * Purpose:
 *  - Bootstrap a default Super Admin user in a controlled manner
 *  - Intended to be run manually or via CI/CD workflow dispatch only
 *    (never on app startup or automatic deployments)
 *
 * Security Notes:
 *  - Credentials are sourced from environment variables only (dev/local)
 *  - In production, credentials MUST come from a secure secret manager
 *    (AWS Secrets Manager, HashiCorp Vault, etc.)
 *  - Password hashing is delegated to the User model's pre-save hook
 *  - Script is idempotent (safe to run multiple times)
 *
 * Environments:
 *  - Local / Dev (via .env)
 *  - Production-ready when integrated with AWS Secrets Manager
 *
 * Future Enhancements:
 *  - Send audit logs for admin creation to centralized logging system
 */

import mongoose from "mongoose";
import dotenv from "dotenv";
import User from "../src/models/user.model.js";
import Role from "../src/models/role.model.js";
// Load environment variables for local/dev environments.
// In production, these should come from the runtime environment
// or a secure secret manager like AWS Secrets Manager or Vault.
dotenv.config();

// Destructure and provide defaults for optional values
const {
  MONGO_URI,
  SUPER_ADMIN_FIRST_NAME,
  SUPER_ADMIN_LAST_NAME,
  SUPER_ADMIN_EMAIL,
  SUPER_ADMIN_PASSWORD,
  NODE_ENV,
} = process.env;

/**
 * Validate critical configuration.
 * ---------------------------------------------------
 * Fail fast if essential credentials or DB connection string are missing.
 * This prevents partial/insecure state.
 */
function validateConfig() {
  if (!MONGO_URI) throw new Error("MONGO_URI is required");
  if (!SUPER_ADMIN_EMAIL) throw new Error("SUPER_ADMIN_EMAIL is required");
  if (!SUPER_ADMIN_PASSWORD)
    throw new Error("SUPER_ADMIN_PASSWORD is required");

  // Basic validation for email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(SUPER_ADMIN_EMAIL))
    throw new Error("SUPER_ADMIN_EMAIL is invalid");
}

/**
 * Establish a connection to MongoDB.
 * ---------------------------------------------------
 * This is isolated from server.js to ensure that seeding
 * does not depend on runtime application behavior.
 */
async function connectToDatabase() {
  await mongoose.connect(MONGO_URI);
  console.log("✅ Database connected");
}

/**
 * Gracefully disconnect from MongoDB.
 * ---------------------------------------------------
 * Wrapped in try/catch to prevent unhandled errors during cleanup.
 */
async function closeDatabase() {
  try {
    await mongoose.disconnect();
    console.log("🔌 Database disconnected");
  } catch (err) {
    console.warn("⚠️ Failed to disconnect database:", err.message);
  }
}

/**
 * Check if Super Admin exists and create if missing.
 * ---------------------------------------------------
 * - Idempotent: will not create duplicates
 * - Uses UserModel.save() to ensure pre-save hooks (e.g., password hashing) run
 * - Marks the user as a system user for audit purposes
 */
async function createSuperAdminIfMissing() {
  const role = await Role.findOne({ name: "super-admin" });
  if (!role) throw new Error("Role not found");

  const existing = await User.findOne({ role: role._id }).lean();
  if (existing) {
    console.log("ℹ️ Super Admin already exists. No action taken.");

    // Optional: send audit log for attempt to seed when admin exists
    // sendAuditLog({ eventType: "SUPER_ADMIN_EXISTS", email: SUPER_ADMIN_EMAIL, environment: NODE_ENV });

    return false;
  }

  const user = new User({
    firstName: SUPER_ADMIN_FIRST_NAME,
    lastName: SUPER_ADMIN_LAST_NAME || "",
    email: SUPER_ADMIN_EMAIL,
    password: SUPER_ADMIN_PASSWORD, // plain text → pre-save hook handles hashing
    role: role._id,
    status: 1,
    isSystemUser: true, // distinguishes system-created accounts
  });

  await user.save();
  console.log("✅ Super Admin created:", SUPER_ADMIN_EMAIL);

  // Optional: send audit log for creation
  // sendAuditLog({ eventType: "SUPER_ADMIN_CREATED", email: SUPER_ADMIN_EMAIL, environment: NODE_ENV, timestamp: new Date().toISOString() });

  return true;
}

/**
 * Main execution function.
 * ---------------------------------------------------
 * - Validates config
 * - Connects to DB
 * - Creates Super Admin if missing
 * - Ensures proper cleanup with disconnect
 * - Sets process exit code for CI/CD pipelines
 */
async function run() {
  console.log("🔐 Starting Super Admin seed...");

  try {
    validateConfig();
    await connectToDatabase();
    await createSuperAdminIfMissing();
  } catch (err) {
    console.error("❌ Seed failed:", err.message);

    // Optional: alert operations team (Slack/email) without exposing secrets
    // sendAlert(`Super Admin seed failed: ${err.message}`);

    process.exitCode = 1; // non-zero exit code signals CI/CD failure
  } finally {
    await closeDatabase();
    // Explicit exit to ensure consistent behavior in CI/CD or container environments
    process.exit(process.exitCode || 0);
  }
}

// Execute the seed function
run();
