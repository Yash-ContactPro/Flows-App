import express from "express";
import {
  saveSmtpSettings,
  getSmtpSettings,
} from "../controllers/settings.controller.js";
import { adminOnly, protect } from "../middlewares/auth.middleware.js";

const smtpRouter = express.Router();


// Save / Update
smtpRouter.post("/smtp", protect, saveSmtpSettings);

// Fetch for UI
smtpRouter.get("/smtp", protect, getSmtpSettings);

export default smtpRouter;
