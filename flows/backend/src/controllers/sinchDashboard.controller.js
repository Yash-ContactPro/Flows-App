// controllers/sinchProjectController.js
import ConvApiDetails from "../models/ConvApiSetting.model.js";
import SinchProject from "../models/sinchDashboard.model.js";

/* ---------------- GET ALL PROJECTS ---------------- */
export const getProjects = async (req, res) => {
  try {
    const projects = await SinchProject.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: projects });
  } catch (error) {
    console.error("Error fetching projects:", error);
    res.status(500).json({ success: false, message: "Failed to fetch projects" });
  }
};

/* ---------------- CREATE PROJECT ---------------- */
// controllers/sinchProjectController.js

export const createProject = async (req, res) => {
  try {
    const {
      configProfileName,
      sinchProjectId,
      region,
      keyId,
      keySecret,
      isDefault,
    } = req.body;

    // Validation
    if (!configProfileName || !sinchProjectId || !region || !keyId || !keySecret) {
      return res.status(400).json({
        success: false,
        message:
          "All fields are required: configProfileName, sinchProjectId, region, keyId, keySecret",
      });
    }

    // If new project is set as default, unset default for all others
    if (isDefault === true) {
      await SinchProject.updateMany({}, { isDefault: false });
    }

    const newProject = new SinchProject({
      configProfileName,
      sinchProjectId,
      region,
      keyId,
      keySecret,
      isDefault: Boolean(isDefault),
    });

    await newProject.save();
    res.status(201).json({ success: true, data: newProject });
  } catch (error) {
    console.error("Error creating project:", error);
    res.status(500).json({ success: false, message: "Failed to create project" });
  }
};


/* ---------------- UPDATE PROJECT ---------------- */
// controllers/sinchProjectController.js

export const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { isDefault } = req.body;

    // If setting this project as default, unset default for all others
    if (isDefault === true) {
      await SinchProject.updateMany({ _id: { $ne: id } }, { isDefault: false });
    }

    const updated = await SinchProject.findByIdAndUpdate(id, req.body, { new: true });

    if (!updated) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    console.error("Error updating project:", error);
    res.status(500).json({ success: false, message: "Failed to update project" });
  }
};


/* ---------------- DELETE PROJECT ---------------- */
export const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await SinchProject.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    res.status(200).json({ success: true, message: "Project deleted successfully" });
  } catch (error) {
    console.error("Error deleting project:", error);
    res.status(500).json({ success: false, message: "Failed to delete project" });
  }
};




// ----------------------
// Get ConvAPI Settings
// ----------------------
export const getConvApiSettings = async (req, res) => {
  try {
    const settings = await ConvApiDetails.findOne();
    res.status(200).json({
      success: true,
      data: settings || {},
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ----------------------
// Create / Update ConvAPI Settings
// ----------------------
export const saveConvApiSettings = async (req, res) => {
  const { CONVAPI_ENDPOINT_URL, TEMPLATE_STORE_URL } = req.body;

  if (!CONVAPI_ENDPOINT_URL || !TEMPLATE_STORE_URL) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }

  try {
    let settings = await ConvApiDetails.findOne();

    if (settings) {
      settings.CONVAPI_ENDPOINT_URL = CONVAPI_ENDPOINT_URL;
      settings.TEMPLATE_STORE_URL = TEMPLATE_STORE_URL;
      await settings.save();
    } else {
      settings = await ConvApiDetails.create({
        CONVAPI_ENDPOINT_URL,
        TEMPLATE_STORE_URL,
      });
    }

    res.status(200).json({
      success: true,
      data: settings,
      message: "ConvAPI settings saved successfully",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};