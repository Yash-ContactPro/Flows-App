import express from "express";
import { deleteQueue, getSettings, saveSettings } from "../controllers/contactPro.controller.js";

const contactPro = express.Router();

// GET /api/settings/contact-pro
contactPro.get("/contact-pro", getSettings);

// POST /api/settings/contact-pro
contactPro.post("/contact-pro", saveSettings);


// Delete a queue
contactPro.delete("/contact-pro/queue/:queueId", deleteQueue);

export default contactPro;
