import mongoose from "mongoose";
import { createSystemModel } from "../utils/systemModelConfig.js";


const EmailTemplateSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true, 
      index: true,
    },

    subject: {
      type: String,
      required: true,
    },

    body: {
      type: String,
      required: true,
    },

    variables: {
      type: [String], // ["userName", "resetLink"]
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const EmailTemplate = createSystemModel("EmailTemplate",EmailTemplateSchema)
export default EmailTemplate;