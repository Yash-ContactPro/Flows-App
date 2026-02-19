/**
 * flows.routes.js
 * ---------------------------------------------------
 * Purpose:
 *  - Define flows-related API routes
 *
 */

import express from "express"
import { getFlows } from "../controllers/flows.controller.js";
import { protect } from "../middlewares/auth.middleware.js";



const flowsRouter = express.Router();


/**
 * @route   GET /api/users/flows
 * @desc    Returns current existing flows on flows builder
 * @access  Protected
 */

flowsRouter.get("/", protect, getFlows);

export default flowsRouter;