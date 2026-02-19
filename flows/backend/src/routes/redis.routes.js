import express from "express";
import { getRedisSetting, saveRedisSetting } from "../controllers/redis.controller.js";

const redisRouter = express.Router();

// Get existing Redis settings
redisRouter.post("/saveSetting", saveRedisSetting);

// Create or update Redis settings
redisRouter.get("/getSetting", getRedisSetting);

export default redisRouter;
