import ConversationStorageSettings from "../models/conversationStorageSettings.model.js";

/**
 * Save / Update Storage Settings
 */
export const saveConversationStorageSettings = async (req, res, next) => {
  try {
    const {
      STORAGE_TYPE,
      S3_BUCKET_NAME,
      S3_REGION,
      S3_ACCESS_KEY,
      S3_SECRET_KEY,
      LOCAL_STORAGE_PATH,
    } = req.body;

    // ---------- Validation ----------
    if (!STORAGE_TYPE) {
      return res.status(400).json({
        success: false,
        message: "Storage type is required.",
      });
    }

    if (STORAGE_TYPE === "s3") {
      if (
        !S3_BUCKET_NAME ||
        !S3_REGION ||
        !S3_ACCESS_KEY ||
        !S3_SECRET_KEY
      ) {
        return res.status(400).json({
          success: false,
          message: "All S3 configuration fields are required.",
        });
      }
    }

    if (STORAGE_TYPE === "disk" && !LOCAL_STORAGE_PATH) {
      return res.status(400).json({
        success: false,
        message: "Local storage path is required.",
      });
    }

    // ---------- Deactivate old config ----------
    await ConversationStorageSettings.updateMany(
      { isActive: true },
      { isActive: false }
    );

    // ---------- Create new config ----------
    const settings = await ConversationStorageSettings.create({
      storageType: STORAGE_TYPE,

      s3:
        STORAGE_TYPE === "s3"
          ? {
              bucketName: S3_BUCKET_NAME,
              region: S3_REGION,
              accessKeyId: S3_ACCESS_KEY,
              secretAccessKey: S3_SECRET_KEY,
            }
          : undefined,

      localDisk:
        STORAGE_TYPE === "disk"
          ? {
              storagePath: LOCAL_STORAGE_PATH,
            }
          : undefined,

      isActive: true,
      createdBy: req.user?.id, // optional auth
    });

    return res.status(201).json({
      success: true,
      message: "Conversation storage settings saved successfully.",
      data: {
        id: settings._id,
        storageType: settings.storageType,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Active Storage Settings
 */
export const getActiveConversationStorageSettings = async (req, res, next) => {
  try {
    const settings = await ConversationStorageSettings.findOne({
      isActive: true,
    })
    .select("+s3.accessKeyId +s3.secretAccessKey")
    .lean();

    if (!settings) {
      return res.status(200).json({
        success: true,
        data: null,
      });
    }

    // // Never expose secrets
    // if (settings.s3) {
    //   delete settings.s3.accessKeyId;
    //   delete settings.s3.secretAccessKey;
    // }

    return res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};
