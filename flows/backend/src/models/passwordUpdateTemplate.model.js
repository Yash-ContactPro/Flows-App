import mongoose from "mongoose";

const passwordUpdateTemplateSchema = new mongoose.Schema(
  {
    EMAIL_SUBJECT: {
      type: String,
      required: true,
      trim: true,
    },
    PASSWORD_UPDATE_MESSAGE: {
      type: String,
      required: true,
      trim: true,
    },
    VARIABLES: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true } // automatically adds createdAt and updatedAt
);

const Password_Template = mongoose.model("sys_update_password_template", passwordUpdateTemplateSchema);

export default Password_Template;
