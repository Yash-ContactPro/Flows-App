// routes/sinchRoutes.js
import express from "express";
import { createProject, deleteProject, getConvApiSettings, getProjects, saveConvApiSettings, updateProject } from "../controllers/sinchDashboard.controller.js";

const sinchRouter = express.Router();

/* ---------------- SINCH PROJECT ROUTES ---------------- */
sinchRouter.get("/projects", getProjects);
sinchRouter.post("/projects", createProject);
sinchRouter.put("/projects/:id", updateProject);
sinchRouter.delete("/projects/:id", deleteProject);


// GET ConvAPI settings
sinchRouter.get("/settings/convapi", getConvApiSettings);

// POST / Create or Update ConvAPI settings
sinchRouter.post("/settings/convapi", saveConvApiSettings);

export default sinchRouter;
