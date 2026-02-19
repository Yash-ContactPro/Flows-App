/**
 * database.js
 * MongoDB Connection Configuration
 * ---------------------------------------------------
 * 
 * Purpose:
 *  - Centralized MongoDB connection management
 *  - Establishes connection with Mongoose and configurable options
 *  - Monitors connection state and handles disconnection events
 *  - Ensures only one active connection at a time
 *
 * Key Features:
 *  - Graceful handling of existing connections before reconnecting
 *  - Event listeners for connection state changes (connected, disconnected, error)
 *  - Server selection timeout to fail fast on unreachable database
 *  - Error logging without exposing sensitive connection details
 *
 * Usage Example:
 *  import connectDB from './config/database.js';
 *  await connectDB(); // Uses MONGO_URI from environment
 *  await connectDB('custom_mongo_uri'); // Or pass custom URI
 *
 * Environment Variables Required:
 *  MONGO_URI - MongoDB connection string (for default usage)
 */

import mongoose from "mongoose";

/**
 * Establish MongoDB connection
 * 
 * @param {string} MONGO_URI - MongoDB connection string (defaults to process.env.MONGO_URI)
 * @returns {Promise<void>} Resolves when connection is established
 * @throws {Error} Exits process on connection failure
 */
const connectDB = async (MONGO_URI = process.env.MONGO_URI) => {
  try {
    // Validate that connection URI is provided
    if (!MONGO_URI) {
      throw new Error("MONGO_URI environment variable is not defined");
    }

    // Close any existing connection to avoid connection leaks
    // Mongoose connection states: 0=disconnected, 1=connected, 2=connecting, 3=disconnecting
    if (mongoose.connection.readyState !== 0) {
      console.log("⚠️ Closing existing database connection...");
      await mongoose.disconnect();
    }

    // Connect to MongoDB with optimized options
    // serverSelectionTimeoutMS: Fail quickly if database is unreachable (prevents hanging)
    // connectTimeoutMS: Initial connection timeout
    // socketTimeoutMS: Operations timeout
    // These help in containerized/CI-CD environments where network issues should fail fast
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    // Connection successful
    console.log("✅ MongoDB connected successfully");

    // Set up connection event listeners for monitoring and debugging
    // These listeners track connection state changes throughout the application lifecycle
    
    /**
     * Triggered when connection is lost (network issue, server down, timeout)
     * Application can still accept requests but database operations will fail
     */
    mongoose.connection.on("disconnected", () => {
      console.warn("⚠️ MongoDB disconnected. Check your database or network.");
    });

    /**
     * Triggered when connection is re-established after being lost
     * Mongoose automatically attempts to reconnect based on its retry logic
     */
    mongoose.connection.on("reconnected", () => {
      console.log("🔄 MongoDB reconnected");
    });

    /**
     * Triggered on connection errors
     * Examples: authentication failure, invalid URI, DNS resolution failure
     */
    mongoose.connection.on("error", (err) => {
      console.error("❌ MongoDB connection error:", err.message);
    });

    // Note: Process signal handlers (SIGINT, SIGTERM) are managed in server.js
    // to ensure coordinated shutdown across all components (server, database, etc.)
    // Do not duplicate signal handlers here to avoid race conditions and conflicts



  } catch (error) {
    // Connection failed - log error and exit
    // Exit code 1 signals failure to the environment (CI/CD, container orchestration)
    // This prevents the application from starting in a broken state
    console.error("❌ MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

export default connectDB;
