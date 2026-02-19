import mongoose from "mongoose";
import { createSystemModel } from "../utils/systemModelConfig.js";

const ConvApiSettingSchema = new mongoose.Schema(
  {
    CONVAPI_ENDPOINT_URL: {
      type: String,
      required: true,
      trim: true,
    },
    TEMPLATE_STORE_URL: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

const ConvApiDetails = createSystemModel("ConvApi_Details", ConvApiSettingSchema);

export default ConvApiDetails;