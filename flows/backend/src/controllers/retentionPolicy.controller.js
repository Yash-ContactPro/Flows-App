import RetentionPolicy from "../models/retentionPolicy.model.js";

/**
 * Create or Update Retention Policy
 * Only one active policy should exist
 */
export const saveRetentionPolicy = async (req, res, next) => {
  try {
    const { retentionValue, retentionUnit } = req.body;

    if (!retentionValue || !retentionUnit) {
      return res.status(400).json({
        success: false,
        message: "Retention value and unit are required.",
      });
    }

    // Deactivate existing policy (if any)
    await RetentionPolicy.updateMany(
      { isActive: true },
      { isActive: false }
    );

    // Create new active policy
    const policy = await RetentionPolicy.create({
      retentionValue,
      retentionUnit,
      isActive: true,
      createdBy: req.user?.id, // optional (auth middleware)
    });

    return res.status(201).json({
      success: true,
      message: "Retention policy saved successfully.",
      data: policy,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Active Retention Policy
 */
export const getActiveRetentionPolicy = async (req, res, next) => {
  try {
    const policy = await RetentionPolicy.findOne({ isActive: true });

    return res.status(200).json({
      success: true,
      data: policy,
    });
  } catch (error) {
    next(error);
  }
};
