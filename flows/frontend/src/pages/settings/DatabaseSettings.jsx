import React, { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import { CheckCircle, XCircle } from "lucide-react";
import API from "../../utils/api.js";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";

const DatabaseSettings = () => {
  const [form, setForm] = useState({
    DB_HOST: "",
    DB_NAME: "",
    DB_USERNAME: "",
    DB_PASSWORD: "",
    DB_PORT: "",
  });

  const [originalPassword, setOriginalPassword] = useState(""); // store real password
  const [showMaskedPassword, setShowMaskedPassword] = useState(true); // always show dummy asterisks initially
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("disconnected");
  const [showConfirm, setShowConfirm] = useState(false);

  const isMounted = useRef(true);

  // ----------------------
  // Fetch database settings
  // ----------------------
  useEffect(() => {
    isMounted.current = true;

    const fetchDatabaseSettings = async () => {
      try {
        const { data } = await API.get("/settings/database");
        if (data.success && data.data && isMounted.current) {
          setForm({
            DB_HOST: data.data.DB_HOST || "",
            DB_NAME: data.data.DB_NAME || "",
            DB_USERNAME: data.data.DB_USERNAME || "",
            DB_PASSWORD: "", // start empty
            DB_PORT: data.data.DB_PORT || "",
          });

          setOriginalPassword(data.data.DB_PASSWORD || "");
          setShowMaskedPassword(true); // show dummy asterisks even if password is empty
       
          setStatus(data.sameConnectionAsSaved ? "connected" : "disconnected");
        }
      } catch (err) {
        console.error("Failed to fetch database settings:", err);
        toast.error("Failed to load database settings.");
        if (isMounted.current) setStatus("disconnected");
      }
    };

    fetchDatabaseSettings();

    return () => {
      isMounted.current = false;
    };
  }, []);

  // ----------------------
  // Validation
  // ----------------------
  const validateForm = useCallback(() => {
    if (!form.DB_HOST.trim()) {
      toast.error("Host is required.");
      return false;
    }
    if (!form.DB_NAME.trim()) {
      toast.error("Database Name is required.");
      return false;
    }
    if (!form.DB_USERNAME.trim()) {
      toast.error("Database Username is required.");
      return false;
    }
    if (!form.DB_PASSWORD.trim() && !originalPassword) {
      toast.error("Database Password is required.");
      return false;
    }
    if (!form.DB_PORT.toString().trim()) {
      toast.error("Port is required.");
      return false;
    }

    const portNumber = Number(form.DB_PORT);
    if (isNaN(portNumber) || portNumber <= 0 || portNumber > 65535) {
      toast.error("Port must be a valid number between 1 and 65535.");
      return false;
    }

    return true;
  }, [form, originalPassword]);

  // ----------------------
  // Handlers
  // ----------------------
  const handleChange = useCallback((e) => {
    const { name, value } = e.target;

    if (name === "DB_PORT") {
      if (/^\d*$/.test(value)) {
        setForm((prev) => ({ ...prev, [name]: value }));
      }
      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handlePasswordFocus = () => {
    setShowMaskedPassword(false); // hide dummy asterisks on focus
    setForm((prev) => ({ ...prev, DB_PASSWORD: "" })); // clear field
  };

  const handleSaveClick = useCallback(
    (e) => {
      e.preventDefault();
      if (!validateForm()) return;
      setShowConfirm(true);
    },
    [validateForm]
  );

  const handleConfirmSave = useCallback(async () => {
    setShowConfirm(false);
    setLoading(true);

    const payload = {
      ...form,
      DB_PASSWORD: form.DB_PASSWORD || originalPassword, // fallback if empty
    };

    try {
      toast.success("Database settings saved successfully!");
      const { data } = await API.post("/settings/database", payload);
      
      if (data.success) {
        toast.success("DB connection updated successfully!");
        if (isMounted.current) {
          setStatus("connected");
          setOriginalPassword(payload.DB_PASSWORD);
          setShowMaskedPassword(true); // show dummy asterisks again after save
          setForm((prev) => ({ ...prev, DB_PASSWORD: "" })); // keep input empty visually
        }
      } else {
        toast.error(data.message || "Failed to save database settings.");
        if (isMounted.current) setStatus("disconnected");
      }
    } catch (err) {
      console.error("Error saving database settings:", err);
      toast.error(err.response.data.message|| "Server error. Please try again.");
      if (isMounted.current) setStatus("disconnected");
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [form, originalPassword]);

  // ----------------------
  // Render
  // ----------------------
  return (
    <div className="page">
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1">Database Settings</h2>
        <p className="text-sm text-gray-500">Configure database connection details.</p>
      </div>

      <div className="card p-6">
        {/* Status Banner */}
        <div
          className={`w-1/2 mb-6 rounded-xl p-4 flex items-start gap-3 border ${
            status === "connected"
              ? "bg-green-50 border-green-200"
              : "bg-red-50 border-red-200"
          }`}
          role="status"
          aria-live="polite"
        >
          {status === "connected" ? (
            <CheckCircle size={28} className="text-green-600 flex-shrink-0" aria-hidden="true" />
          ) : (
            <XCircle size={28} className="text-red-600 flex-shrink-0" aria-hidden="true" />
          )}

          <div>
            <h4 className={`font-semibold ${status === "connected" ? "text-green-700" : "text-red-700"}`}>
              {status === "connected" ? "Connected to Database" : "Database Not Connected"}
            </h4>
            <p className="text-sm text-gray-600 mt-1">
              {status === "connected"
                ? "Successfully connected to the database."
                : "Unable to connect. Please check your configuration."}
            </p>
          </div>
        </div>

        <h3 className="text-lg font-semibold mb-6 pb-3">Database Configuration</h3>

        <form onSubmit={handleSaveClick} noValidate>
          {/* Host */}
          <div className="mb-5">
            <label htmlFor="DB_HOST" className="block font-semibold text-sm mb-1">
              Host <span className="text-red-600">*</span>
            </label>
            <input
              id="DB_HOST"
              type="text"
              name="DB_HOST"
              value={form.DB_HOST}
              onChange={handleChange}
              className="w-1/2 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoComplete="off"
              required
              aria-required="true"
            />
          </div>

          {/* Database Name */}
          <div className="mb-5">
            <label htmlFor="DB_NAME" className="block font-semibold text-sm mb-1">
              Database Name <span className="text-red-600">*</span>
            </label>
            <input
              id="DB_NAME"
              type="text"
              name="DB_NAME"
              value={form.DB_NAME}
              onChange={handleChange}
              className="w-1/2 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoComplete="off"
              required
              aria-required="true"
            />
          </div>

          {/* Username */}
          <div className="mb-5">
            <label htmlFor="DB_USERNAME" className="block font-semibold text-sm mb-1">
              Database Username <span className="text-red-600">*</span>
            </label>
            <input
              id="DB_USERNAME"
              type="text"
              name="DB_USERNAME"
              value={form.DB_USERNAME}
              onChange={handleChange}
              className="w-1/2 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoComplete="username"
              required
              aria-required="true"
            />
          </div>

          {/* Password */}
          <div className="mb-5">
            <label htmlFor="DB_PASSWORD" className="block font-semibold text-sm mb-1">
              Database Password <span className="text-red-600">*</span>
            </label>
            <input
              id="DB_PASSWORD"
              type="password"
              name="DB_PASSWORD"
              value={showMaskedPassword ? "*****" : form.DB_PASSWORD}
              onFocus={handlePasswordFocus}
              onChange={handleChange}
              className="w-1/2 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoComplete="new-password"
              required={!originalPassword} // required only if no original password
              aria-required="true"
            />
          </div>

          {/* Port */}
          <div className="mb-6">
            <label htmlFor="DB_PORT" className="block font-semibold text-sm mb-1">
              Port <span className="text-red-600">*</span>
            </label>
            <input
              id="DB_PORT"
              type="text"
              name="DB_PORT"
              value={form.DB_PORT}
              onChange={handleChange}
              inputMode="numeric"
              pattern="[0-9]*"
              className="w-1/2 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoComplete="off"
              required
              aria-required="true"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`btn-primary ${loading ? "opacity-70 cursor-not-allowed" : ""}`}
            aria-disabled={loading}
          >
            {loading ? "Saving..." : "Save Settings"}
          </button>
        </form>
      </div>

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={showConfirm}
        title="Save Database Settings"
        message="Are you sure you want to save and apply these database settings?"
        confirmText="Yes, Save"
        cancelText="Cancel"
        variant="warning"
        onConfirm={handleConfirmSave}
        onCancel={() => setShowConfirm(false)}
      />
    </div>
  );
};

export default DatabaseSettings;
