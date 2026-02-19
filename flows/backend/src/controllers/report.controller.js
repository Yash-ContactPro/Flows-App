import mongoose from "mongoose";

/**
 * Helper to parse pagination params
 */
const parsePagination = (query) => {
  const page = parseInt(query.page) || 1;
  const limit = parseInt(query.limit) || 10;
  return { page, limit };
};

/**
 * Helper to parse date range
 */
const parseDateFilter = (startDate, endDate) => {
  if (startDate && endDate) {
    return {
      $gte: new Date(startDate),
      $lte: new Date(endDate),
    };
  }
  return undefined;
};

/**
 * GET /api/conversations
 */
export const getAllConversations = async (req, res) => {
  try {
    const { page, limit } = parsePagination(req.query);
    const { channel, status, startDate, endDate, projectId } = req.query;

    const db = mongoose.connection.db;
    const collection = db.collection("sys_conversations");

    const filter = {};

    if (projectId) filter.projectId = projectId;
    if (status && status !== "All Status") filter.status = status;
    if (channel && channel !== "All Channels") {
      filter["contact.channelIdentities.channel"] = channel;
    }
    const dateFilter = parseDateFilter(startDate, endDate);
    if (dateFilter) filter.startedAt = dateFilter;

    const conversations = await collection
      .find(filter)
      .sort({ startedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    const total = await collection.countDocuments(filter);

    const formattedData = conversations.map((conv) => {
      const started = conv.startedAt ? new Date(conv.startedAt) : null;
      const ended = conv.endedAt ? new Date(conv.endedAt) : null;
      const duration =
        started && ended ? Math.max(0, Math.round((ended - started) / 60000)) : 0;

      let messagesCount = 0;
      if (Array.isArray(conv.messages)) messagesCount = conv.messages.length;
      else if (typeof conv.messagesCount === "number") messagesCount = conv.messagesCount;
      else if (conv.metrics?.totalMessages) messagesCount = conv.metrics.totalMessages;

      return {
        _id: conv._id,
        conversationId: conv.conversationId || "N/A",
        user: conv.contact?.channelIdentities?.[0]?.identity || "N/A",
        channel: conv.contact?.channelIdentities?.[0]?.channel || "UNKNOWN",
        startedAt: conv.startedAt,
        endedAt: conv.endedAt,
        duration,
        messagesCount,
        status: conv.status || "UNKNOWN",
      };
    });

    return res.status(200).json({ success: true, total, page, limit, data: formattedData });
  } catch (error) {
    console.error("Error fetching conversations:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * GET /api/users
 */
export const getAllUsers = async (req, res) => {
  try {
    const { page, limit } = parsePagination(req.query);
    const { status, startDate, endDate, projectId } = req.query;

    const db = mongoose.connection.db;
    const collection = db.collection("sys_conversations");

    const filter = {};
    if (projectId) filter.projectId = projectId;
    if (status && status !== "All Status") filter.status = status;
    const dateFilter = parseDateFilter(startDate, endDate);
    if (dateFilter) filter.startedAt = dateFilter;

    // Aggregate by user
    const pipeline = [
      { $match: filter },
      {
        $group: {
          _id: "$contact.channelIdentities.identity",
          totalConversations: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] },
          },
          abandoned: {
            $sum: { $cond: [{ $eq: ["$status", "ABANDONED"] }, 1, 0] },
          },
          failed: {
            $sum: { $cond: [{ $eq: ["$status", "FAILED"] }, 1, 0] },
          },
        },
      },
      { $sort: { totalConversations: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
    ];

    const users = await collection.aggregate(pipeline).toArray();
    const total = await collection.distinct("contact.channelIdentities.identity", filter);
    const totalCount = total.length;

    const formattedData = users.map((u) => ({
      _id: u._id || "UNKNOWN",
      user: u._id || "UNKNOWN",
      totalConversations: u.totalConversations,
      completed: u.completed,
      abandoned: u.abandoned,
      failed: u.failed,
    }));

    return res.status(200).json({ success: true, total: totalCount, page, limit, data: formattedData });
  } catch (error) {
    console.error("Error fetching users:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * GET /api/channels
 */
export const getAllChannels = async (req, res) => {
  try {
    const { page, limit } = parsePagination(req.query);
    const { status, startDate, endDate, projectId } = req.query;

    const db = mongoose.connection.db;
    const collection = db.collection("sys_conversations");

    const filter = {};
    if (projectId) filter.projectId = projectId;
    if (status && status !== "All Status") filter.status = status;
    const dateFilter = parseDateFilter(startDate, endDate);
    if (dateFilter) filter.startedAt = dateFilter;

    // Aggregate by channel
    const pipeline = [
      { $match: filter },
      {
        $group: {
          _id: "$contact.channelIdentities.channel",
          totalConversations: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] },
          },
          abandoned: {
            $sum: { $cond: [{ $eq: ["$status", "ABANDONED"] }, 1, 0] },
          },
          failed: {
            $sum: { $cond: [{ $eq: ["$status", "FAILED"] }, 1, 0] },
          },
        },
      },
      { $sort: { totalConversations: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
    ];

    const channels = await collection.aggregate(pipeline).toArray();
    const total = await collection.distinct("contact.channelIdentities.channel", filter);
    const totalCount = total.length;

    const formattedData = channels.map((c) => ({
      _id: c._id || "UNKNOWN",
      channel: c._id || "UNKNOWN",
      totalConversations: c.totalConversations,
      completed: c.completed,
      abandoned: c.abandoned,
      failed: c.failed,
    }));

    return res.status(200).json({ success: true, total: totalCount, page, limit, data: formattedData });
  } catch (error) {
    console.error("Error fetching channels:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * GET /api/flows
 */
export const getAllFlows = async (req, res) => {
  try {
    const { page, limit } = parsePagination(req.query);
    const { status, startDate, endDate, projectId } = req.query;

    const db = mongoose.connection.db;
    const collection = db.collection("sys_conversations");

    const filter = {};
    if (projectId) filter.projectId = projectId;
    if (status && status !== "All Status") filter.status = status;
    const dateFilter = parseDateFilter(startDate, endDate);
    if (dateFilter) filter.startedAt = dateFilter;

    // Aggregate by flow
    const pipeline = [
      { $match: filter },
      {
        $group: {
          _id: "$flowName",
          totalConversations: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] },
          },
          abandoned: {
            $sum: { $cond: [{ $eq: ["$status", "ABANDONED"] }, 1, 0] },
          },
          failed: {
            $sum: { $cond: [{ $eq: ["$status", "FAILED"] }, 1, 0] },
          },
        },
      },
      { $sort: { totalConversations: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
    ];

    const flows = await collection.aggregate(pipeline).toArray();
    const total = await collection.distinct("flowName", filter);
    const totalCount = total.length;

    const formattedData = flows.map((f) => ({
      _id: f._id || "UNKNOWN",
      flowName: f._id || "UNKNOWN",
      totalConversations: f.totalConversations,
      completed: f.completed,
      abandoned: f.abandoned,
      failed: f.failed,
    }));

    return res.status(200).json({ success: true, total: totalCount, page, limit, data: formattedData });
  } catch (error) {
    console.error("Error fetching flows:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};






// GET /api/conversations/messages/:identifier
export const getConversationWithMessages = async (req, res) => {
  try {
    const { identifier } = req.params; // can be _id, conversationId, user identity, or channel
    const db = mongoose.connection.db;

    let conversation = null;
    let messages = [];

    // 1️⃣ Check if identifier is a known channel (example: TELEGRAM, WHATSAPP, etc.)
    const knownChannels = ["TELEGRAM", "WHATSAPP", "SMS", "FACEBOOK"]; // add your channels
    if (knownChannels.includes(identifier.toUpperCase())) {
      // 🔹 Only fetch messages from sys_messages where conversation.channel matches
      messages = await db
        .collection("sys_messages")
        .aggregate([
          {
            $lookup: {
              from: "sys_conversations",
              localField: "conversation",
              foreignField: "_id",
              as: "conversationDetails",
            },
          },
          { $unwind: "$conversationDetails" },
          {
            $match: {
              "conversationDetails.contact.channelIdentities.0.channel": identifier.toUpperCase(),
            },
          },
          { $sort: { timestamp: 1 } },
        ])
        .toArray();

      // Format messages
      const formattedMessages = messages.map((msg) => ({
        _id: msg._id,
        messageId: msg.messageId,
        text: msg.message?.textMessage?.text || "",
        direction: msg.direction,
        timestamp: msg.timestamp,
        createdAt: msg.createdAt,
        conversationId: msg.conversationDetails.conversationId,
        user: msg.conversationDetails.contact?.channelIdentities?.[0]?.identity || "N/A",
      }));

      return res.status(200).json({
        success: true,
        data: {
          channel: identifier,
          totalMessages: formattedMessages.length,
          messages: formattedMessages,
        },
      });
    }

    // 2️⃣ Otherwise, treat identifier as _id, conversationId, or user identity
    let filter = {};
    if (mongoose.Types.ObjectId.isValid(identifier)) {
      filter._id = new mongoose.Types.ObjectId(identifier);
    } else {
      filter = {
        $or: [
          { conversationId: identifier },
          { "contact.channelIdentities.0.identity": identifier },
        ],
      };
    }

    // Fetch conversation
    conversation = await db.collection("sys_conversations").findOne(filter);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    // Fetch messages for this conversation
    messages = await db
      .collection("sys_messages")
      .find({ conversation: conversation._id })
      .sort({ timestamp: 1 })
      .toArray();

    // Format messages
    const formattedMessages = messages.map((msg) => ({
      _id: msg._id,
      messageId: msg.messageId,
      text: msg.message?.textMessage?.text || "",
      direction: msg.direction,
      timestamp: msg.timestamp,
      createdAt: msg.createdAt,
    }));

    // Format conversation response
    const response = {
      _id: conversation._id,
      conversationId: conversation.conversationId,
      user: conversation.contact?.channelIdentities?.[0]?.identity || "N/A",
      channel: conversation.contact?.channelIdentities?.[0]?.channel || "UNKNOWN",
      status: conversation.status,
      startedAt: conversation.startedAt,
      endedAt: conversation.endedAt,
      totalMessages: formattedMessages.length,
      messages: formattedMessages,
    };

    return res.status(200).json({ success: true, data: response });
  } catch (error) {
    console.error("Error fetching conversation/messages:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};
