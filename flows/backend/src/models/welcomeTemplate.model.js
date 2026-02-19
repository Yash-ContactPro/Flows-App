import mongoose from "mongoose";

const welcomeTemplateSchema = new mongoose.Schema(
  {
    EMAIL_SUBJECT: { type: String, required: true, trim: true },
    WELCOME_MESSAGE: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

// The collection name in MongoDB will be 'sys_welcometemplate'
export default mongoose.model("WelcomeTemplate", welcomeTemplateSchema, "sys_welcome_template");
