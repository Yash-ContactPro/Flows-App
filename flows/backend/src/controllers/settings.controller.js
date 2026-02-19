import validator from "validator";
import bcrypt from "bcryptjs";
import smtpConfiguration from "../models/smtpConfiguration.model.js";

/**
 * Create or update SMTP settings
 */

export const saveSmtpSettings = async (req, res) => {
  try {
    const {
      SMTP_HOST,
      SMTP_PORT,
      SMTP_ENCRYPTION,
      SMTP_USERNAME,
      SMTP_PASSWORD,
      FROM_EMAIL,
      FROM_NAME,
    } = req.body;

    // ---------- VALIDATIONS ----------
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USERNAME || !FROM_EMAIL || !FROM_NAME) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be filled.",
      });
    }

    if (!validator.isFQDN(SMTP_HOST)) {
      return res.status(400).json({ success: false, message: "Invalid SMTP host." });
    }

    if (!validator.isInt(String(SMTP_PORT), { min: 1, max: 65535 })) {
      return res.status(400).json({ success: false, message: "Invalid SMTP port." });
    }

    if (SMTP_ENCRYPTION && !["tls", "ssl", "none"].includes(SMTP_ENCRYPTION)) {
      return res.status(400).json({ success: false, message: "Invalid encryption type." });
    }

    if (!validator.isEmail(FROM_EMAIL)) {
      return res.status(400).json({ success: false, message: "Invalid From email address." });
    }

    if (!SMTP_PASSWORD || SMTP_PASSWORD.length < 8) {
      return res.status(400).json({
        success: false,
        message: "SMTP password must be at least 8 characters.",
      });
    }

    // ---------- UPSERT: UPDATE EXISTING OR CREATE ----------
    const smtpConfig = await smtpConfiguration.findOne();

    const newData = {
      smtpHost: SMTP_HOST,
      smtpPort: SMTP_PORT,
      smtpEncryption: SMTP_ENCRYPTION || "tls",
      smtpUsername: SMTP_USERNAME,
      smtpPassword: SMTP_PASSWORD, // store plaintext for nodemailer
      fromEmail: FROM_EMAIL,
      fromName: FROM_NAME,
      isActive: true,
    };

    let savedConfig;
    if (smtpConfig) {
      // Update existing
      Object.assign(smtpConfig, newData);
      savedConfig = await smtpConfig.save();
    } else {
      // Create new
      savedConfig = await smtpConfiguration.create(newData);
    }

    // Exclude password from API response
    const { smtpPassword, ...dataWithoutPassword } = savedConfig.toObject();

    return res.json({
      success: true,
      message: "SMTP settings saved successfully.",
      data: dataWithoutPassword,
    });

  } catch (error) {
    console.error("SMTP Controller Error:", error);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};


/**
 * Get SMTP Settings (Single Config)
 */
export const getSmtpSettings = async (req, res) => {
  try {
    const smtpConfig = await smtpConfiguration.findOne().select("-smtpPassword");

    return res.json({
      success: true,
      data: smtpConfig || null,
    });
  } catch (error) {
    console.error("SMTP Controller Error:", error);
    return res.status(500).json({ success: false, message: "Failed to load SMTP settings." });
  }
};
