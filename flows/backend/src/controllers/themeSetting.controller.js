import ThemeSetting from "../models/themeSetting.model.js";

/**
 * ---------------------------------------
 * Get Theme Settings
 * ---------------------------------------
 */
export const getThemeSettings = async (req, res, next) => {
  try {
    const settings = await ThemeSetting.findOne({});

    res.status(200).json({
      success: true,
      data: settings || {
        SITE_NAME: "",
        SUPPORT_EMAIL: "",
        VERSION: "",
      },
    });
  } catch (error) {
    console.error("Get Theme Settings Error:", error);
    next(error);
  }
};

/**
 * ---------------------------------------
 * Save / Update Theme Settings
 * ---------------------------------------
 */
export const saveThemeSettings = async (req, res, next) => {
  try {
    const { SITE_NAME, SUPPORT_EMAIL, VERSION } = req.body;

    // Basic Validation
    if (!SITE_NAME || !SUPPORT_EMAIL || !VERSION) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Upsert (single settings document pattern)
    const settings = await ThemeSetting.findOneAndUpdate(
      {},
      {
        SITE_NAME,
        SUPPORT_EMAIL,
        VERSION,
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    res.status(200).json({
      success: true,
      message: "Theme settings saved successfully",
      data: settings,
    });
  } catch (error) {
    console.error("Save Theme Settings Error:", error);

    // Mongoose Validation Error Handling
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors)
          .map((e) => e.message)
          .join(", "),
      });
    }

    next(error);
  }
};
