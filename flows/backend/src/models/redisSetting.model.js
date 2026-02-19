import mongoose from "mongoose";

const redisSettingSchema = new mongoose.Schema(
  {
    defaultMode: {
      type: String,
      enum: ["chatbot", "agent"],
      default: "chatbot",
      required: true,
    },
    stageOneTime: {
      type: Number,
      required: [true, "Stage One Time is required"],
    },
    stageOneMessage: {
      type: String,
      required: [true, "Stage One Message is required"],
      trim: true,
    },
    stageTwoTime: {
      type: Number,
      required: [true, "Stage Two Time is required"],
    },
    stageTwoMessage: {
      type: String,
      required: [true, "Stage Two Message is required"],
      trim: true,
    },
  },
  { timestamps: true }
);

// Collection name: sys_redis
const RedisSetting = mongoose.model("sys_redis", redisSettingSchema);

export default RedisSetting;
