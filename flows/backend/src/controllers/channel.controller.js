import channelModel from "../models/channel.model.js";

// GET /channels
export const getChannels = async (req, res) => {
  try {
    const channels = await channelModel.find().sort({ createdAt: -1 });
    res.json({ success: true, data: channels });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// POST /channels
export const addChannel = async (req, res) => {
  const { name } = req.body;

  if (!name?.trim()) {
    return res.status(400).json({ success: false, message: "Name is required" });
  }

  try {
    const exists = await channelModel.findOne({ name: name.trim() });
    if (exists) {
      return res.status(400).json({ success: false, message: "Channel already exists" });
    }

    const channel = await channelModel.create({ name: name.trim() });
    res.json({ success: true, data: channel });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to add channel" });
  }
};

// PUT /channels/:id
export const updateChannel = async (req, res) => {
  const { name } = req.body;

  if (!name?.trim()) {
    return res.status(400).json({ success: false, message: "Name is required" });
  }

  try {
    const channel = await channelModel.findById(req.params.id);
    if (!channel) return res.status(404).json({ success: false, message: "Channel not found" });

    channel.name = name.trim();
    await channel.save();

    res.json({ success: true, data: channel });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to update channel" });
  }
};

// DELETE /channels/:id
export const deleteChannel = async (req, res) => {
  try {
    const channel = await channelModel.findById(req.params.id);
    if (!channel) return res.status(404).json({ success: false, message: "Channel not found" });

    await channel.deleteOne();
    res.json({ success: true, message: "Channel deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to delete channel" });
  }
};

// PUT /channels/:id/toggle-status
export const toggleStatus = async (req, res) => {
  try {
    const channel = await channelModel.findById(req.params.id);
    if (!channel) return res.status(404).json({ success: false, message: "Channel not found" });

    channel.status = channel.status === 1 ? 0 : 1;
    await channel.save();

    res.json({ success: true, data: channel });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to update status" });
  }
};
