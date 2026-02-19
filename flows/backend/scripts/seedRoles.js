/**
 * seedRoles.js
 * ---------------------------------------------------
 * Purpose:
 *  - Seed default roles into the MongoDB database
 *  - Supports system roles like super-admin, admin, power-user, etc.
 *  - Ensures the database has initial role data for role-based access control (RBAC)
 *  - Updates existing roles or creates new ones if they don't exist
 *
 * Notes:
 *  - Uses Mongoose for MongoDB operations
 *  - Make sure MONGO_URI in .env is correct
 *  - Close the connection after seeding to prevent hanging scripts
 */

import mongoose from "mongoose";
import dotenv from "dotenv";
import Role from "../src/models/role.model.js";

dotenv.config(); // Load environment variables from .env

async function seedRoles() {
  try {
    // ------------------------------
    // 1️⃣ Connect to MongoDB
    // ------------------------------
    // Use the connection string from .env
    console.log("🔄 Connecting to MongoDB...");
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ MongoDB connected");

    // ------------------------------
    // 2️⃣ Define default system roles
    // ------------------------------
    // These roles are used for access control in the application
    const roles = [
      { 
        name: "super-admin", 
        description: "Full system access with unrestricted user management, settings configuration, and flow administration capabilities.",
        weight: 0,
      },
      { 
        name: "admin", 
        description: "Elevated privileges to manage users, configure system settings, and administer flows with restrictions on creating administrator-level accounts.",
        weight: 1, 
      },
      { 
        name: "power-user", 
        description: "Advanced flow management permissions including create, edit, and delete operations without access to user administration or system settings.",
        weight: 2, 
      },
      { 
        name: "standard-user", 
        description: "Standard flow management access with create and edit capabilities, excluding deletion privileges and system configuration.",
        weight: 3, 
      },
      { 
        name: "restricted-user", 
        description: "Read-only access limited to viewing flows without modification, deletion, or administrative permissions.",
        weight: 4, 
      },
    ];

    // ------------------------------
    // 3️⃣ Upsert roles (update if exists, create if not)
    // ------------------------------
    let createdCount = 0;
    let updatedCount = 0;

    for (const role of roles) {
      // Use updateOne with upsert option
      // This updates the role if it exists, or creates it if it doesn't
      const result = await Role.updateOne(
        { name: role.name }, // Filter: find role by name
        { $set: role },      // Update: set all role fields
        { upsert: true }     // Options: create if doesn't exist
      );

      if (result.upsertedCount > 0) {
        createdCount++;
        console.log(`  ➕ Created role: ${role.name}`);
      } else if (result.modifiedCount > 0) {
        updatedCount++;
        console.log(`  ✏️  Updated role: ${role.name}`);
      } else {
        console.log(`  ✓  Role unchanged: ${role.name}`);
      }
    }

    console.log(`\n✅ Seeding complete: ${createdCount} created, ${updatedCount} updated`);

    // ------------------------------
    // 4️⃣ Close MongoDB connection
    // ------------------------------
    await mongoose.connection.close();
    console.log("✅ MongoDB connection closed");
  } catch (err) {
    // Log any errors encountered during the seeding process
    console.error("❌ Seeding error:", err);
    process.exit(1); // Exit with error code
  }
}

// Execute the seeding function
seedRoles();