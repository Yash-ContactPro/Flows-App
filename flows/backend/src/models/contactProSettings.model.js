import mongoose from "mongoose";

const QueueSchema = new mongoose.Schema({
  name: { type: String, required: true },
  id: { type: String, required: true },
  channelId: { type: String, required: true },
  channelName: { type: String, required: true },
});

const ContactProSettingsSchema = new mongoose.Schema(
  {
    // Tenant Details
    HOST: { type: String, required: true },
    PROJECT_ID: { type: String, required: true },
    CONV_API_TOKEN: { type: String, required: true },
    QUEUES: [QueueSchema],

    // Sending
    SENDING_CONV_API_TOKEN: { type: String },

    // Receiving
    RECEIVING_WEBHOOK_URL: { type: String },
    RECEIVING_KEY: { type: String },
    RECEIVING_SECRET: { type: String },

    // Events Handling
    EVENTS_WEBHOOK_URL: { type: String },
    EVENTS_KEY: { type: String },
    EVENTS_SECRET: { type: String },
  },
  { timestamps: true }
);

export default mongoose.model("sys_contact_pro_settings", ContactProSettingsSchema);
