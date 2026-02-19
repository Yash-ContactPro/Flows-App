import mongoose from "mongoose";

const ConversationStorageSettingsSchema = new mongoose.Schema(
  {
    storageType: {
      type: String,
      enum: ["s3", "disk"],
      required: true,
      default: "s3",
    },

    // ---- S3 CONFIG ----
    s3: {
      bucketName: {
        type: String,
        trim: true,
      },
      region: {
        type: String,
        trim: true,
      },
      accessKeyId: {
        type: String,
        select: false, // never return by default
      },
      secretAccessKey: {
        type: String,
        select: false, // never return by default
      },
    },

    // ---- LOCAL DISK CONFIG ----
    localDisk: {
      storagePath: {
        type: String,
        trim: true,
      },
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Only one active storage config allowed
ConversationStorageSettingsSchema.index({ isActive: 1 });

export default mongoose.model(
  "sys_Conversation_Storage_Settings",
  ConversationStorageSettingsSchema
);
