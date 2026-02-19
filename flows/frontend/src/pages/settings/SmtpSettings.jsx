import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../utils/api.js"; // Axios instance

const SmtpSettings = () => {
  // Initial form state
  const initialForm = {
    SMTP_HOST: "",
    SMTP_PORT: "",
    SMTP_ENCRYPTION: "",
    SMTP_USERNAME: "",
    SMTP_PASSWORD: "",
    FROM_EMAIL: "noreply@example.com",
    FROM_NAME: "Flows Manager",
  };

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // ----------------------
  // LOAD EXISTING SETTINGS
  // ----------------------
  useEffect(() => {
    const fetchSmtpSettings = async () => {
      try {
        const res = await API.get("/settings/smtp", { withCredentials: true });
        if (res.data?.data) {
          const data = res.data.data;
          setForm({
            SMTP_HOST: data.smtpHost || "",
            SMTP_PORT: data.smtpPort || "",
            SMTP_ENCRYPTION: data.smtpEncryption || "",
            SMTP_USERNAME: data.smtpUsername || "",
            SMTP_PASSWORD: "", // never prefill password
            FROM_EMAIL: data.fromEmail || "noreply@example.com",
            FROM_NAME: data.fromName || "Flows Manager",
          });
        }
      } catch (err) {
        console.error("Failed to fetch SMTP settings", err);
      }
    };

    fetchSmtpSettings();
  }, []);

  // ----------------------
  // FORM HANDLERS
  // ----------------------
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    setForm((prev) => ({
      ...initialForm,
      FROM_EMAIL: prev.FROM_EMAIL,
      FROM_NAME: prev.FROM_NAME,
    }));
    setMessage(null);
  };

  const handleSave = async () => {
    setLoading(true);
    setMessage(null);
    console.log(form)
    // Basic validation
    if (!form.SMTP_HOST || !form.SMTP_PORT || !form.SMTP_ENCRYPTION || !form.SMTP_USERNAME || !form.FROM_EMAIL || !form.FROM_NAME || !form.SMTP_PASSWORD) {
      setMessage({ type: "error", text: "Please fill in all required fields." });
      toast.error("Please fill in all required fields.")
      setLoading(false);
      return;
    }

    try {
      const res = await API.post("/settings/smtp", form, { withCredentials: true });

      if (res.data?.success) {
        setMessage({ type: "success", text: res.data.message || "SMTP settings saved successfully!" });
        toast.success("SMTP settings saved successfully!")
        // Keep all fields, only clear password
        // setForm((prev) => ({ ...prev, SMTP_PASSWORD: "" }));
      } else {
        setMessage({ type: "error", text: res.data?.message || "Failed to save SMTP settings." });
        toast.error(res.data?.message || "Failed to save SMTP settings.")
      }
    } catch (err) {
      console.error("Failed to save SMTP settings", err);
      setMessage({ type: "error", text: err.response?.data?.message || "Server error. Please try again." });
      toast.error(err.response?.data?.message || "Server error. Please try again." )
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
        <h2 className="text-2xl font-bold mb-1">SMTP Configuration</h2>
        <p className="text-sm text-gray-500">
          Configure email transport settings for outgoing system emails.
        </p>
      </div>

      {/* Card */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-6 pb-3 border-b border-gray-200">
          SMTP Server Settings
        </h3>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          noValidate
        >
          {/* Host & Port */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label htmlFor="SMTP_HOST" className="block font-semibold text-sm mb-1">
                SMTP Host <span className="text-red-600">*</span>
              </label>
              <input
                id="SMTP_HOST"
                name="SMTP_HOST"
                type="text"
                value={form.SMTP_HOST}
                onChange={handleChange}
                placeholder="smtp.example.com"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="SMTP_PORT" className="block font-semibold text-sm mb-1">
                SMTP Port <span className="text-red-600">*</span>
              </label>
              <input
                id="SMTP_PORT"
                name="SMTP_PORT"
                type="number"
                value={form.SMTP_PORT}
                onChange={handleChange}
                placeholder="587"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
              />
            </div>
          </div>

          {/* Encryption & Username */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label htmlFor="SMTP_ENCRYPTION" className="block font-semibold text-sm mb-1">
                Encryption Type <span className="text-red-600">*</span>
              </label>
              <select
                id="SMTP_ENCRYPTION"
                name="SMTP_ENCRYPTION"
                value={form.SMTP_ENCRYPTION}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none bg-white cursor-pointer"
              >
                <option value="">Select encryption</option>
                <option value="tls">TLS</option>
                <option value="ssl">SSL</option>
                <option value="none">None</option>
              </select>
            </div>

            <div>
              <label htmlFor="SMTP_USERNAME" className="block font-semibold text-sm mb-1">
                SMTP Username <span className="text-red-600">*</span>
              </label>
              <input
                id="SMTP_USERNAME"
                name="SMTP_USERNAME"
                type="text"
                value={form.SMTP_USERNAME}
                onChange={handleChange}
                placeholder="user@example.com"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
              />
            </div>
          </div>

          {/* Password & From Email */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label htmlFor="SMTP_PASSWORD" className="block font-semibold text-sm mb-1">
                SMTP Password <span className="text-red-600">*</span>
              </label>
              <input
                id="SMTP_PASSWORD"
                name="SMTP_PASSWORD"
                type="password"
                value={form.SMTP_PASSWORD}
                onChange={handleChange}
                placeholder="********"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="FROM_EMAIL" className="block font-semibold text-sm mb-1">
                From Email <span className="text-red-600">*</span>
              </label>
              <input
                id="FROM_EMAIL"
                name="FROM_EMAIL"
                type="email"
                value={form.FROM_EMAIL}
                onChange={handleChange}
                placeholder="noreply@example.com"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
              />
            </div>
          </div>

          {/* From Name */}
          <div className="mb-6">
            <label htmlFor="FROM_NAME" className="block font-semibold text-sm mb-1">
              From Name <span className="text-red-600">*</span>
            </label>
            <input
              id="FROM_NAME"
              name="FROM_NAME"
              type="text"
              value={form.FROM_NAME}
              onChange={handleChange}
              placeholder="Flows Manager"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
          </div>

         

          {/* Buttons */}
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? "Saving..." : "Save Settings"}
            </button>
            <button type="button" onClick={handleReset} className="px-5 py-3 rounded-xl font-semibold bg-gray-200 text-gray-600">
              Reset
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SmtpSettings;
