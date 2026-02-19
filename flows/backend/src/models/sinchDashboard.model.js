import mongoose from "mongoose";
import { createSystemModel } from "../utils/systemModelConfig.js";

const SinchProjectSchema = new mongoose.Schema(
  {
    configProfileName: {
      type: String,
      required: [true, "Config Profile Name is required"],
      trim: true,
    },
    sinchProjectId: {
      type: String,
      required: [true, "Sinch Project ID is required"],
      trim: true,
    },
    region: {
      type: String,
      enum: ["EU", "US"],
      required: [true, "Region is required"],
      trim: true,
    },
    keyId: {
      type: String,
      required: [true, "Key ID is required"],
      trim: true,
    },
    keySecret: {
      type: String,
      required: [true, "Key Secret is required"],
      trim: true,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Export the model using ES modules
const SinchProject = createSystemModel("SinchProject", SinchProjectSchema);
export default SinchProject;
