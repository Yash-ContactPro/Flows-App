import mongoose from "mongoose";
import { createSystemModel } from "../utils/systemModelConfig.js";

const themeSettingSchema = new mongoose.Schema(
  {
    SITE_NAME: {
      type: String,
      required: [true, "Site name is required"],
      trim: true,
      minlength: [2, "Site name must be at least 2 characters"],
    },

    SUPPORT_EMAIL: {
      type: String,
      required: [true, "Support email is required"],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email address"],
    },

    VERSION: {
      type: String,
      required: [true, "Application version is required"],
      trim: true,
      match: [
        /^\d+\.\d+\.\d+$/,
        "Version must follow semantic versioning format (e.g. 1.0.0)",
      ],
    },
  },
  {
    timestamps: true,
  }
);

// Single document settings collection
const ThemeSetting = createSystemModel(
  "theme_settings",
  themeSettingSchema
);

export default ThemeSetting;
