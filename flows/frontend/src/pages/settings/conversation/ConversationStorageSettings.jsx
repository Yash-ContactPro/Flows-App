import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../utils/api.js"; // Axios instance

const ConversationStorageSettings = () => {
  // ----------------------
  // INITIAL STATE
  // ----------------------
  const initialForm = {
    STORAGE_TYPE: "s3",
    S3_BUCKET_NAME: "",
    S3_REGION: "",
    S3_ACCESS_KEY: "",
    S3_SECRET_KEY: "",
    LOCAL_STORAGE_PATH: "",
  };

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);

  // ----------------------
  // LOAD EXISTING SETTINGS
  // ----------------------
  useEffect(() => {
    const fetchStorageSettings = async () => {
      try {
        const res = await API.get("/settings/conversation-storage", {
          withCredentials: true,
        });

        if (res.data?.data) {
          const data = res.data.data;

          setForm({
            STORAGE_TYPE: data.storageType || "s3",
            S3_BUCKET_NAME: data.s3?.bucketName || "",
            S3_REGION: data.s3?.region || "",
            S3_ACCESS_KEY: data.s3?.accessKeyId || "", // never prefill secrets
            S3_SECRET_KEY: data.s3?.secretAccessKey || "",
            LOCAL_STORAGE_PATH: data.localDisk?.storagePath || "",
          });
        }
      } catch (err) {
        console.error("Failed to load conversation storage settings", err);
        toast.error("Failed to load conversation storage settings.");
      }
    };

    fetchStorageSettings();
  }, []);

  // ----------------------
  // FORM HANDLERS
  // ----------------------
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    setForm(initialForm);
  };

  // ----------------------
  // SAVE HANDLER
  // ----------------------
  const handleSave = async () => {
    setLoading(true);

    // ---------- Validation ----------
    if (form.STORAGE_TYPE === "s3") {
      if (
        !form.S3_BUCKET_NAME ||
        !form.S3_REGION ||
        !form.S3_ACCESS_KEY ||
        !form.S3_SECRET_KEY
      ) {
        toast.error("Please fill in all required S3 fields.");
        setLoading(false);
        return;
      }
    }

    if (form.STORAGE_TYPE === "disk" && !form.LOCAL_STORAGE_PATH) {
      toast.error("Please provide a local storage directory path.");
      setLoading(false);
      return;
    }

    try {
      const res = await API.post(
        "/settings/conversation-storage",
        form,
        { withCredentials: true }
      );

      if (res.data?.success) {
        toast.success(
          res.data.message ||
            "Conversation storage settings saved successfully!"
        );
      } else {
        toast.error(
          res.data?.message ||
            "Failed to save conversation storage settings."
        );
      }
    } catch (err) {
      console.error("Save storage settings failed", err);
      toast.error(
        err.response?.data?.message || "Server error. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // ----------------------
  // RENDER
  // ----------------------
  return (
    <div className="page">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1">
          Conversation Storage Settings
        </h2>
        <p className="text-sm text-gray-500">
          Configure where conversation history, call recordings, and related
          files are stored.
        </p>
      </div>

      {/* Card */}
      <div className="card">
        <p className="text-sm text-gray-600 mb-6">
          Choose a storage option for conversation data. S3 is recommended for
          scalable production environments.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          noValidate
        >
          {/* Storage Type */}
          <div className="mb-5">
            <label className="block font-semibold text-sm mb-1">
              Storage Type <span className="text-red-600">*</span>
            </label>
            <select
              name="STORAGE_TYPE"
              value={form.STORAGE_TYPE}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-white cursor-pointer focus:outline-none"
            >
              <option value="s3">S3 / S3-Compatible Storage</option>
              <option value="disk">Local Disk Storage</option>
            </select>
          </div>

          {/* S3 Storage */}
          {form.STORAGE_TYPE === "s3" && (
            <>
              <h3 className="text-base font-semibold mb-3">
                S3 Storage Details
              </h3>

              <div className="mb-4">
                <label className="block font-semibold text-sm mb-1">
                  Bucket Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  name="S3_BUCKET_NAME"
                  value={form.S3_BUCKET_NAME}
                  onChange={handleChange}
                  placeholder="conversation-bucket"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                />
              </div>

              <div className="mb-4">
                <label className="block font-semibold text-sm mb-1">
                  Region <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  name="S3_REGION"
                  value={form.S3_REGION}
                  onChange={handleChange}
                  placeholder="us-east-1"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                />
              </div>

              <div className="mb-4">
                <label className="block font-semibold text-sm mb-1">
                  Access Key ID <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  name="S3_ACCESS_KEY"
                  value={form.S3_ACCESS_KEY}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                />
              </div>

              <div className="mb-5">
                <label className="block font-semibold text-sm mb-1">
                  Secret Access Key <span className="text-red-600">*</span>
                </label>
                <input
                  type="password"
                  name="S3_SECRET_KEY"
                  value={form.S3_SECRET_KEY}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                />
              </div>
            </>
          )}

          {/* Local Disk Storage */}
          {form.STORAGE_TYPE === "disk" && (
            <>
              <h3 className="text-base font-semibold mb-3">
                Local Disk Storage Details
              </h3>

              <div className="mb-1">
                <label className="block font-semibold text-sm mb-1">
                  Storage Directory Path <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  name="LOCAL_STORAGE_PATH"
                  value={form.LOCAL_STORAGE_PATH}
                  onChange={handleChange}
                  placeholder="/var/www/app/storage/conversations"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                />
              </div>

              <small className="text-xs text-gray-400">
                Ensure the application has read/write permissions for this
                directory.
              </small>
            </>
          )}

          {/* Warning */}
          <div className="mt-5 mb-6 p-4 rounded-md border border-yellow-300 bg-yellow-50 text-orange-700 text-sm font-semibold">
            ⚠ Local disk storage is recommended only for single-server or
            on-premise deployments. Use S3 for scalability and redundancy.
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? "Saving..." : "Save Settings"}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="px-5 py-3 rounded-xl font-semibold bg-gray-200 text-gray-600"
            >
              Reset
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ConversationStorageSettings;
