import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../utils/api.js"; // Axios instance

const ConversationHistoryRetentionPolicy = () => {
  // ----------------------
  // INITIAL STATE
  // ----------------------
  const initialForm = {
    RETENTION_VALUE: "",
    RETENTION_UNIT: "",
  };

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);

  // ----------------------
  // LOAD EXISTING POLICY
  // ----------------------
  useEffect(() => {
    const fetchRetentionPolicy = async () => {
      try {
        const res = await API.get("/settings/retention-policy", {
          withCredentials: true,
        });

        if (res.data?.data) {
          setForm({
            RETENTION_VALUE: res.data.data.retentionValue || "",
            RETENTION_UNIT: res.data.data.retentionUnit || "",
          });
        }
      } catch (err) {
        console.error("Failed to load retention policy", err);
        toast.error("Failed to load retention policy.");
      }
    };

    fetchRetentionPolicy();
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

    // Validation
    if (!form.RETENTION_VALUE || !form.RETENTION_UNIT) {
      toast.error("Please enter a retention value and select a unit.");
      setLoading(false);
      return;
    }

    if (Number(form.RETENTION_VALUE) <= 0) {
      toast.error("Retention value must be greater than zero.");
      setLoading(false);
      return;
    }

    try {
      const payload = {
        retentionValue: Number(form.RETENTION_VALUE),
        retentionUnit: form.RETENTION_UNIT,
      };

      const res = await API.post(
        "/settings/retention-policy",
        payload,
        { withCredentials: true }
      );

      if (res.data?.success) {
        toast.success(
          res.data.message || "Retention policy saved successfully!"
        );
      } else {
        toast.error(res.data?.message || "Failed to save retention policy.");
      }
    } catch (err) {
      console.error("Save retention policy failed", err);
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
          Conversation History Retention Policy
        </h2>
        <p className="text-sm text-gray-500">
          Control how long conversation history and call-related data are stored.
        </p>
      </div>

      {/* Card */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">
          Data Retention Settings
        </h3>

        <p className="text-sm text-gray-600 mb-6">
          Data older than the selected retention period will be permanently
          deleted from the system.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          noValidate
        >
          {/* Retention Period */}
          <div className="mb-4">
            <label className="block font-semibold text-sm mb-1">
              Retention Period <span className="text-red-600">*</span>
            </label>

            <div className="flex gap-3">
              <input
                type="number"
                min="1"
                name="RETENTION_VALUE"
                value={form.RETENTION_VALUE}
                onChange={handleChange}
                placeholder="Enter value"
                className="w-32 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
              />

              <select
                name="RETENTION_UNIT"
                value={form.RETENTION_UNIT}
                onChange={handleChange}
                className="w-40 px-3 py-2 text-sm border border-gray-300 rounded-md bg-white cursor-pointer focus:outline-none"
              >
                <option value="">Select unit</option>
                <option value="days">Day(s)</option>
                <option value="months">Month(s)</option>
                <option value="years">Year(s)</option>
              </select>
            </div>

            <small className="block text-xs text-gray-400 mt-2">
              Example: <strong>12 Months</strong> will remove all data older than
              12 months.
            </small>
          </div>

          {/* Warning */}
          <div className="mt-5 mb-6 p-4 rounded-md border border-yellow-300 bg-yellow-50 text-orange-700 text-sm font-semibold">
            ⚠ Deleting old data is irreversible. Ensure compliance and audit
            requirements are met.
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
            >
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

export default ConversationHistoryRetentionPolicy;
