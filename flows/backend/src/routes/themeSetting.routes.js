import express from "express";
import {
  getThemeSettings,
  saveThemeSettings,
} from "../controllers/themeSetting.controller.js";

const themeRouter = express.Router();

// GET theme settings
themeRouter.get("/theme", getThemeSettings);

// SAVE / UPDATE theme settings
themeRouter.post("/theme", saveThemeSettings);

export default themeRouter;
