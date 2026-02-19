import Password_Template from "../models/passwordUpdateTemplate.model.js";

// Create or update the single password update template
export const savePasswordUpdateTemplate = async (req, res) => {
  try {
    const { EMAIL_SUBJECT, PASSWORD_UPDATE_MESSAGE, VARIABLES } = req.body;

    if (!EMAIL_SUBJECT || !PASSWORD_UPDATE_MESSAGE) {
      return res.status(400).json({ success: false, message: "Required fields missing" });
    }

    // Upsert: find one template and update it, or create if it doesn't exist
    const updatedTemplate = await Password_Template.findOneAndUpdate(
      {}, // empty filter to always target the single template
      { EMAIL_SUBJECT, PASSWORD_UPDATE_MESSAGE, VARIABLES },
      { new: true, upsert: true } // create if doesn't exist
    );

    res.status(200).json({ success: true, data: updatedTemplate });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// Get the single password update template
export const getPasswordUpdateTemplate = async (req, res) => {
  try {
    const template = await Password_Template.findOne();
    if (!template) {
      return res.status(404).json({ success: false, message: "Template not found" });
    }

    res.status(200).json({ success: true, data: template });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
