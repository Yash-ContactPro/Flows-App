import express from "express";
import { getTemplate, saveTemplate } from "../controllers/template.controller.js";

const templateRouter = express.Router();

// templateRouter.post("/saveWelcomeTemplate", saveWelcomeTemplate);
// templateRouter.get("/getWelcomeTemplate", getWelcomeTemplate);


templateRouter.post("/saveTemplate", saveTemplate);
templateRouter.get("/getTemplate/:key", getTemplate);

export default templateRouter;
