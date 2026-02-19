import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import API from "../../utils/api.js";

const ThemeSettings = () => {
  const [form, setForm] = useState({
    SITE_NAME: "",
    SUPPORT_EMAIL: "",
    VERSION: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // ----------------------
  // LOAD EXISTING SETTINGS
  // ----------------------
  useEffect(() => {
    const fetchThemeSettings = async () => {
      try {
        const { data } = await API.get("/settings/theme");

        if (data.success && data.data) {
          setForm({
            SITE_NAME: data.data.SITE_NAME || "",
            SUPPORT_EMAIL: data.data.SUPPORT_EMAIL || "",
            VERSION: data.data.VERSION || "",
          });
        }
      } catch (err) {
        console.error("Failed to fetch theme settings", err);
        toast.error("Failed to load theme settings.");
      }
    };

    fetchThemeSettings();
  }, []);

  // ----------------------
  // FORM HANDLERS
  // ----------------------
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    setForm({
      SITE_NAME: "",
      SUPPORT_EMAIL: "",
      VERSION: "",
    });
    setMessage(null);
  };

  const handleSave = async () => {
    setLoading(true);
    setMessage(null);

    if (!form.SITE_NAME || !form.SUPPORT_EMAIL || !form.VERSION) {
      const errorMsg = "Please fill in all required fields.";
      setMessage({ type: "error", text: errorMsg });
      toast.error(errorMsg);
      setLoading(false);
      return;
    }

    try {
      const { data } = await API.post("/settings/theme", form);

      if (data.success) {
        const successMsg = "Theme settings saved successfully!";
        setMessage({ type: "success", text: successMsg });
        toast.success(successMsg);
        setTimeout(() => setMessage(null), 3000);
      } else {
        const errorMsg = data.message || "Failed to save settings.";
        setMessage({ type: "error", text: errorMsg });
        toast.error(errorMsg);
      }
    } catch (error) {
      const errorMsg = "Server error. Please try again.";
      setMessage({ type: "error", text: errorMsg });
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // ----------------------
  // RENDER
  // ----------------------
  return (
    <div className="page">
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1">Site Settings</h2>
        <p className="text-sm text-gray-500">
          Configure site name, support email address, and version.
        </p>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold mb-6 pb-3">
          General Settings
        </h3>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          noValidate
        >
          {/* Site Name */}
          <div className="mb-5">
            <label
              htmlFor="SITE_NAME"
              className="block font-semibold text-sm mb-1"
            >
              Site Name <span className="text-red-600">*</span>
            </label>
            <input
              id="SITE_NAME"
              type="text"
              name="SITE_NAME"
              placeholder="Enter site name"
              value={form.SITE_NAME}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
          </div>

          {/* Support Email */}
          <div className="mb-5">
            <label
              htmlFor="SUPPORT_EMAIL"
              className="block font-semibold text-sm mb-1"
            >
              Support Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="SUPPORT_EMAIL"
              type="email"
              name="SUPPORT_EMAIL"
              placeholder="support@example.com"
              value={form.SUPPORT_EMAIL}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
          </div>

          {/* Version */}
          <div className="mb-5">
            <label
              htmlFor="VERSION"
              className="block font-semibold text-sm mb-1"
            >
              Application Version <span className="text-red-600">*</span>
            </label>
            <input
              id="VERSION"
              type="text"
              name="VERSION"
              placeholder="e.g. 1.0.0"
              value={form.VERSION}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
          </div>

          {/* Buttons */}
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

export default ThemeSettings;
