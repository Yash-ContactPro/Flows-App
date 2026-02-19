import express from "express";
import {
  getPasswordUpdateTemplate,
  savePasswordUpdateTemplate,
} from "../controllers/passwordUpdate.controller.js";

const passwordUpdateTemplate = express.Router();

passwordUpdateTemplate.post("/saveTemplate", savePasswordUpdateTemplate);
passwordUpdateTemplate.get("/getTemplate", getPasswordUpdateTemplate);

export default passwordUpdateTemplate;
