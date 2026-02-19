import express from "express";
import {
  getChannels,
  addChannel,
  updateChannel,
  deleteChannel,
  toggleStatus,
} from "../controllers/channel.controller.js";

const channelRouter = express.Router();

// GET all channels
channelRouter.get("/", getChannels);

// POST add new channel
channelRouter.post("/", addChannel);

// PUT update channel
channelRouter.put("/:id", updateChannel);

// DELETE a channel
channelRouter.delete("/:id", deleteChannel);

// PUT toggle status
channelRouter.put("/:id/toggle-status", toggleStatus);

export default channelRouter;
