import RedisSetting from "../models/redisSetting.model.js";

// Create or update Redis settings
export const saveRedisSetting = async (req, res, next) => {
  try {
    const { stageOneTime, stageOneMessage, stageTwoTime, stageTwoMessage, defaultMode } = req.body;

    if (!stageOneTime || !stageOneMessage || !stageTwoTime || !stageTwoMessage) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    // Optional: validate defaultMode manually (Mongoose will also validate enum)
    if (defaultMode && !["chatbot", "agent"].includes(defaultMode)) {
      return res.status(400).json({ success: false, message: "Invalid default mode" });
    }

    // Upsert: update existing or create new
    const redisSetting = await RedisSetting.findOneAndUpdate(
      {}, // empty filter => always targets the single record
      { stageOneTime, stageOneMessage, stageTwoTime, stageTwoMessage, defaultMode },
      { new: true, upsert: true, runValidators: true } // runValidators ensures defaultMode is validated
    );

    res.status(200).json({ success: true, data: redisSetting });
  } catch (error) {
    console.error(error);
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors).map(e => e.message).join(", "),
      });
    }
    next(error);
  }
};


// Get the single Redis settings
export const getRedisSetting = async (req, res, next) => {
  try {
    const redisSetting = await RedisSetting.findOne();
    if (!redisSetting) {
      return res.status(404).json({ success: false, message: "No Redis settings found" });
    }
    res.json({ success: true, data: redisSetting });
  } catch (error) {
    next(error);
  }
};
