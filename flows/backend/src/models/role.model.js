/**
 * role.model.js
 * ---------------------------------------------------
 * Purpose:
 *  - Defines system roles for RBAC
 *  - Used by sys_users collection
 */

import mongoose from "mongoose";
import { createSystemModel } from "../utils/systemModelConfig.js";
/**
 * ------------------------------
 * Role Schema Definition
 * ------------------------------
 */
const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      enum: [
        "super-admin",
        "admin",
        "power-user",
        "standard-user",
        "restricted-user",
      ],
    },
    description: {
      type: String,
    },
    weight: {
      type: Number,
      default: 100,
    },
    isActive: {
  type: Boolean,
  default: true,
}
  },
  {
    timestamps: true,
  }
);

const Role = createSystemModel("Role", roleSchema);

export default Role;
