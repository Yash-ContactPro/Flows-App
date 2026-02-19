import ContactProSettings from "../models/contactProSettings.model.js";

// Get settings
export const getSettings = async (req, res) => {
  try {
    const settings = await ContactProSettings.findOne({});
    if (!settings) {
      return res.status(404).json({ success: false, message: "Settings not found." });
    }

    // Never return secrets for security
    const data = settings.toObject();
    // delete data.RECEIVING_SECRET;

    res.json({ success: true, data });
  } catch (err) {
    console.error("Error fetching Contact Pro settings:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// Save / Update settings
export const saveSettings = async (req, res) => {
  try {
    const payload = req.body;

      if (payload.QUEUES && Array.isArray(payload.QUEUES)) {
      payload.QUEUES = payload.QUEUES.map(q => ({
        name: q.name,
        id: q.id,
        channelId: q.channelId,
        channelName: q.channelName || "", // fallback to empty string if not provided
      }));
    }

    // Upsert: create if not exists, update if exists
    const settings = await ContactProSettings.findOneAndUpdate(
      {},
      { ...payload },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true, message: "Settings saved successfully!", data: settings });
  } catch (err) {
    console.error("Error saving Contact Pro settings:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};


// ----------------------
// Delete a Queue
// ----------------------
export const deleteQueue = async (req, res) => {
  try {
    const { queueId } = req.params;

    const settings = await ContactProSettings.findOne({});
    if (!settings) return res.status(404).json({ success: false, message: "Settings not found" });

    const queueIndex = settings.QUEUES.findIndex(q => q._id.toString() === queueId);
    if (queueIndex === -1) return res.status(404).json({ success: false, message: "Queue not found" });

    settings.QUEUES.splice(queueIndex, 1);
    await settings.save();

    return res.json({ success: true, message: "Queue deleted successfully" });
  } catch (err) {
    console.error("Error deleting queue:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};