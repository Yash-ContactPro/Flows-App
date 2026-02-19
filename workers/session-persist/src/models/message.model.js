import mongoose from "mongoose";

const StatusSchema = new mongoose.Schema(
    {
        event: String,
        timestamp: Date,
        reason: String
    },
    { _id: false }
);

const MessageSchema = new mongoose.Schema({
    conversation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "sys_conversations",
        required: true
    },
    messageId: { type: String, required: true },
    direction: { type: String, required: true },
    message: { type: mongoose.Schema.Types.Mixed, required: true },
    metaData: { type: mongoose.Schema.Types.Mixed },
    timestamp: { type: Date, required: true },
    status: { type: [StatusSchema], default: [] },
}, {
    timestamps: true
});

MessageSchema.index({ conversation: 1, messageId: 1 }, { unique: true });

export const MessageModel = mongoose.models.Message || mongoose.model("sys_messages", MessageSchema);