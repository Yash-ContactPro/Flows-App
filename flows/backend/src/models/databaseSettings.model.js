import mongoose from "mongoose";
import { createSystemModel } from "../utils/systemModelConfig.js";

const databaseSettingsSchema = new mongoose.Schema(
  {
    DB_HOST: {
      type: String,
      required: true,
    },
    DB_NAME: {
      type: String,
      required: true,
    },
    DB_USERNAME: {
      type: String,
      required: true,
    },
    DB_PASSWORD: {
      type: String,
      required: true,
    },
    DB_PORT: {
      type: Number,
      required: true,
    },
    STATUS:{
      type: Boolean,
      required: true,
      default: false,
    }
  },
  { timestamps: true }
);

const DatabaseSettings = createSystemModel(
  "database_settings",
  databaseSettingsSchema
);
export default DatabaseSettings;