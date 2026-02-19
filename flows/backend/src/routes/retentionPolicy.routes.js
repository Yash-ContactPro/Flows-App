import express from "express";
import {
  saveRetentionPolicy,
  getActiveRetentionPolicy,
} from "../controllers/retentionPolicy.controller.js";

// optional auth / role middleware
// import { protect, adminOnly } from "../middlewares/auth.middleware.js";

const retentionPolicyRoutes = express.Router();

/**
 * GET    /api/retention-policy
 * POST   /api/retention-policy
 */
retentionPolicyRoutes.get(
  "/retention-policy",
  // protect,
  getActiveRetentionPolicy
);

retentionPolicyRoutes.post(
  "/retention-policy",
  // protect,
  // adminOnly,
  saveRetentionPolicy
);

export default retentionPolicyRoutes;
