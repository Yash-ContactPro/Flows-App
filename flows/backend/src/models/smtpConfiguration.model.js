import mongoose from "mongoose";

const smtpConfigurationSchema = new mongoose.Schema(
  {
    smtpHost: {
      type: String,
      required: true,
      trim: true,
    },

    smtpPort: {
      type: Number,
      required: true,
      min: 1,
      max: 65535,
    },

    smtpEncryption: {
      type: String,
      enum: ["tls", "ssl", "none"],
      default: "tls",
    },

    smtpUsername: {
      type: String,
      required: true,
      trim: true,
    },

    smtpPassword: {
      type: String,
      required: true,
      select: false, // 🔐 hide by default
    },

    fromEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    fromName: {
      type: String,
      required: true,
      trim: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model(
  "sys_smtp_configuration",
  smtpConfigurationSchema
);
