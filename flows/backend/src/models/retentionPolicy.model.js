import mongoose from "mongoose";

const RetentionPolicySchema = new mongoose.Schema(
  {
    retentionValue: {
      type: Number,
      required: true,
      min: 1,
    },
    retentionUnit: {
      type: String,
      required: true,
      enum: ["days", "months", "years"],
    },

    // optional but very useful in production
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true, // adds createdAt & updatedAt
  }
);

// Ensure only ONE active retention policy exists
RetentionPolicySchema.index({ isActive: 1 });

export default mongoose.model("sys_Retention_Policy", RetentionPolicySchema);
