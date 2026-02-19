import express from "express";
import {
  getAllConversations,
  getAllUsers,
  getAllChannels,
  getAllFlows,
  getConversationWithMessages,
} from "../controllers/report.controller.js";

const reportRouter = express.Router();

// Conversation Reports
reportRouter.get("/conversations", getAllConversations);

// User Reports
reportRouter.get("/users", getAllUsers);

// Channel Reports
reportRouter.get("/channels", getAllChannels);

// Flow Reports
reportRouter.get("/flows", getAllFlows);



reportRouter.get("/messages/:identifier", getConversationWithMessages);


export default reportRouter;
