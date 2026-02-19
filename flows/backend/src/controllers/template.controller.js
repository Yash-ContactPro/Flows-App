// import Template from "../models/template.model.js";
import EmailTemplate from "../models/email-templates.model.js";

export const saveTemplate = async (req, res) => {
  try {
    const { KEY, EMAIL_SUBJECT, BODY, VARIABLES = [] } = req.body;

    if (!EMAIL_SUBJECT || !BODY) {
      return res.status(400).json({
        success: false,
        message: "EMAIL_SUBJECT and MESSAGE BODY are required",
      });
    }

    const updatedTemplate = await EmailTemplate.findOneAndUpdate(
      { key: KEY },
      {
        key: KEY, // important for upsert consistency
        subject: EMAIL_SUBJECT.trim(),
        body: BODY.trim(),
        variables: Array.isArray(VARIABLES) ? VARIABLES : [],
        isActive: true,
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).json({
      success: true,
      data: updatedTemplate,
    });
  } catch (error) {
    console.error("Template error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};


// // Create or update the single welcome template
// export const saveWelcomeTemplate = async (req, res) => {
//   try {
//     const { EMAIL_SUBJECT, WELCOME_MESSAGE, VARIABLES } = req.body;

//     if (!EMAIL_SUBJECT || !WELCOME_MESSAGE) {
//       return res.status(400).json({ success: false, message: "Required fields missing" });
//     }

//     // Upsert: find one template and update it, or create if it doesn't exist
//     const updatedTemplate = await Template.findOneAndUpdate(
//       {}, // empty filter to always get the first template
//       { EMAIL_SUBJECT, WELCOME_MESSAGE, VARIABLES },
//       { new: true, upsert: true } // upsert creates if not exists
//     );

//     res.status(200).json({ success: true, data: updatedTemplate });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ success: false, message: "Server error" });
//   }
// };

// // Get the single template
// export const getWelcomeTemplate = async (req, res) => {
//   try {
//     const template = await Template.findOne();
//     if (!template) {
//       return res.status(404).json({ success: false, message: "Template not found" });
//     }

//     res.status(200).json({ success: true, data: template });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ success: false, message: "Server error" });
//   }
// };



export const getTemplate = async (req, res) => {
  try {
    const { key } = req.params;
    console.log("Key: "+key)
    const template = await EmailTemplate.findOne({key});
    console.log(template)
    if (!template) {
      return res.status(404).json({ success: false, message: "Template not found" });
    }

    res.status(200).json({ success: true, data: template });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};