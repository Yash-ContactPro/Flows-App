import express from "express";
import {
  getRoles,
  createRole,
  updateRole,
  deleteRole,
  toggleRoleStatus,
} from "../controllers/role.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const roleRoutes = express.Router();

// GET all roles
roleRoutes.get("/",protect,getRoles);


// POST create role
roleRoutes.post("/", createRole);


// Put user role status
roleRoutes.put("/:roleId/status",protect,toggleRoleStatus);


// PUT update role
roleRoutes.put("/:id/update", updateRole);

// DELETE role
roleRoutes.delete("/:id", deleteRole);

export default roleRoutes;
