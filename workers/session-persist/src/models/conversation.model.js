import mongoose from "mongoose";

const ConversationSchema = new mongoose.Schema({
    conversationId: { type: String, required: true },
    projectId: { type: String, required: true },
    appId: { type: String, required: true },
    contact: { type: mongoose.Schema.Types.Mixed, required: true },
    status: { type: String },
    startedAt: Date,
    updatedAt: Date,
    endedAt: Date,
}, { 
    timestamps: { persistedAt: 'updatedAt' }
});

ConversationSchema.index({ projectId: 1, conversationId: 1 }, { unique: true });

export const ConversationModel = mongoose.models.Conversation || mongoose.model("sys_conversations", ConversationSchema);