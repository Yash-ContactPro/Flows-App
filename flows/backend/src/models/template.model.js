import mongoose from "mongoose";

const templateSchema = new mongoose.Schema(
  {
    EMAIL_SUBJECT: {
      type: String,
      required: true,
      trim: true,
    },
    WELCOME_MESSAGE: {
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

const Template = mongoose.model("sys_welcome_template", templateSchema);

export default Template;
