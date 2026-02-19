import express from "express";
import {
  getDatabaseSettings,
  saveDatabaseSettings,
} from "../controllers/databaseSettings.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const dbSettingRouter = express.Router();

dbSettingRouter.get("/database",protect, getDatabaseSettings);
dbSettingRouter.post("/database", protect, saveDatabaseSettings);

export default dbSettingRouter;
