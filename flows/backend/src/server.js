/**
 * server.js
 * ---------------------------------------------------
 * Purpose:
 * - Entry point for the MERN application
 * - Initializes Express server with MongoDB database
 * - Manages application startup and graceful shutdown
 */

/**
 * Load environment variables from .env file
 * Must be called before accessing process.env
 */
import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import connectDB from "./config/database.js";

/**
 * Configuration
 */
const PORT = process.env.PORT || 5000;

/**
 * Global server instance
 * Stores the HTTP server reference for graceful shutdown
 */
let server;


/**
 * Initialize and start the application
 * 
 * Sequence:
 *   1. Connect to MongoDB database
 *   2. Start Express HTTP server
 *   3. Log startup completion and port information
 *
 * Errors during startup will log and terminate the process
 * with exit code 1 to signal failure to the environment
 */
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    console.log("✅ Database connected");

    // Start Express HTTP server and capture the server instance
    // This is needed for graceful shutdown later
    server = app.listen(PORT, () => {
      console.log(`🚀 Server running on port: ${PORT}`);
    });
    
  } catch (error) {
    console.error("❌ Startup Error:", error.message);
    process.exit(1);
  }
};

// Initialize the server
startServer();

/**
 * Graceful shutdown handler
 *
 * Ensures clean termination by:
 *   1. Closing HTTP server connections gracefully
 *   2. Exiting the process with the appropriate exit code
 *
 * @param {number} exitCode - Exit code to use (0 for success, 1+ for errors)
 * 
 * This handler is triggered by:
 *   - SIGTERM (docker stop, kill -15)
 *   - SIGINT (Ctrl+C)
 *   - Uncaught exceptions
 *   - Unhandled promise rejections
 */
const exitHandler = (exitCode = 0) => {
  try {
    console.log("\n⚡ Shutting down gracefully...");

    // Close HTTP server and wait for all connections to finish
    if (server) {
      server.close(() => {
        console.log("✅ HTTP server closed");
        process.exit(exitCode);
      });
    } else {
      process.exit(exitCode);
    }
  } catch (err) {
    console.error("❌ Shutdown Error:", err.message);
    process.exit(1);
  }
};

/**
 * Process Signal Handlers
 * These ensure graceful shutdown on various termination signals
 */

// Handle uncaught synchronous exceptions
// Should rarely occur if async/await is used properly
process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught Exception:", err);
  exitHandler(1);
});

// Handle unhandled promise rejections
// Triggers when a Promise rejects and no .catch() handler exists
process.on("unhandledRejection", (reason) => {
  console.error("❌ Unhandled Rejection:", reason);
  exitHandler(1);
});

// SIGTERM: Graceful termination signal (docker stop, kill -15)
// Allows time for cleanup before process ends
process.on("SIGTERM", () => {
  console.log("\nℹ️ SIGTERM received");
  exitHandler(0);
});

// SIGINT: Interrupt signal (Ctrl+C from terminal)
// Standard user-initiated shutdown
process.on("SIGINT", () => {
  console.log("\nℹ️ SIGINT received");
  exitHandler(0);
});