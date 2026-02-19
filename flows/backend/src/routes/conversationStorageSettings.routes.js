import express from "express";
import {
  saveConversationStorageSettings,
  getActiveConversationStorageSettings,
} from "../controllers/conversationStorageSettings.controller.js";

// import { protect, adminOnly } from "../middlewares/auth.middleware.js";

const conversationStorageSettingsRoutes = express.Router();

/**
 * GET  /api/conversation-storage-settings
 * POST /api/conversation-storage-settings
 */
conversationStorageSettingsRoutes.get(
  "/conversation-storage",
  // protect,
  getActiveConversationStorageSettings
);

conversationStorageSettingsRoutes.post(
  "/conversation-storage",
  // protect,
  // adminOnly,
  saveConversationStorageSettings
);

export default conversationStorageSettingsRoutes;
