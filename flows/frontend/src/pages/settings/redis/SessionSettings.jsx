import React, { useState, useEffect } from "react";
import API from "../../../utils/api.js";
import { toast } from "react-toastify";

const SessionSettings = () => {
  const initialState = {
    defaultMode: "chatbot", // Default mode
    stageOneTime: "",
    stageOneMessage: "",
    stageTwoTime: "",
    stageTwoMessage: "",
  };

  const [form, setForm] = useState(initialState);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // Load existing Redis settings on mount
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await API.get("redis/getSetting");
        if (data.success && data.data) {
          setForm({
            defaultMode: data.data.defaultMode || "chatbot",
            stageOneTime: data.data.stageOneTime || "",
            stageOneMessage: data.data.stageOneMessage || "",
            stageTwoTime: data.data.stageTwoTime || "",
            stageTwoMessage: data.data.stageTwoMessage || "",
          });
        }
      } catch (err) {
        console.error("Failed to fetch Redis settings", err);
      }
    };
    fetchSettings();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    setForm(initialState);
    setMessage(null);
  };

  const handleSave = async () => {
    setLoading(true);
    setMessage(null);

    if (
      !form.defaultMode ||
      !form.stageOneTime ||
      !form.stageOneMessage ||
      !form.stageTwoTime ||
      !form.stageTwoMessage
    ) {
      setMessage({ type: "error", text: "All fields are required." });
      toast.error("All fields are required.");
      setLoading(false);
      return;
    }

    try {
      const { data } = await API.post("redis/saveSetting", form);
      if (data.success) {
        setMessage({
          type: "success",
          text: "Redis settings saved successfully!",
        });
        toast.success("Redis settings saved successfully!");
      } else {
        setMessage({
          type: "error",
          text: data.message || "Failed to save settings.",
        });
        toast.error("Failed to save settings.");
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: "error", text: "Server error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1">
          Redis Session & Timeout Settings
        </h2>
        <p className="text-sm text-gray-500">
          Configure default mode and stage-wise session timeout messages for Redis-based sessions.
        </p>
      </div>

      {/* Default Mode */}
      <div className="card mb-6 p-6 border rounded-md">
        <h3 className="text-lg font-semibold mb-6 pb-3 border-b border-gray-200">
          Default Conversation Mode
        </h3>
        <div className="flex gap-6 mb-2">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="defaultMode"
              value="chatbot"
              checked={form.defaultMode === "chatbot"}
              onChange={handleChange}
              className="accent-blue-500"
            />
            Bot
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="defaultMode"
              value="agent"
              checked={form.defaultMode === "agent"}
              onChange={handleChange}
              className="accent-blue-500"
            />
            Agent
          </label>
        </div>
        <small className="text-xs text-gray-400">
          Bot is selected by default.
        </small>
      </div>

      {/* Session Timeout Configuration */}
      <div className="card p-6 border rounded-md">
        <h3 className="text-lg font-semibold mb-6 pb-3 border-b border-gray-200">
          Session Timeout Configuration
        </h3>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
        >
          {/* Stage One Time */}
          <div className="mb-5">
            <label
              htmlFor="stageOneTime"
              className="block font-semibold text-sm mb-1"
            >
              Stage One Time (Seconds) <span className="text-red-600">*</span>
            </label>
            <input
              type="number"
              name="stageOneTime"
              value={form.stageOneTime}
              onChange={handleChange}
              placeholder="e.g., 60"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
            <small className="text-xs text-gray-400">
              Example: 1 minute = 60 seconds
            </small>
          </div>

          {/* Stage One Message */}
          <div className="mb-5">
            <label
              htmlFor="stageOneMessage"
              className="block font-semibold text-sm mb-1"
            >
              Stage One Message <span className="text-red-600">*</span>
            </label>
            <textarea
              name="stageOneMessage"
              value={form.stageOneMessage}
              onChange={handleChange}
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
          </div>

          {/* Stage Two Time */}
          <div className="mb-5">
            <label
              htmlFor="stageTwoTime"
              className="block font-semibold text-sm mb-1"
            >
              Stage Two Time (Seconds) <span className="text-red-600">*</span>
            </label>
            <input
              type="number"
              name="stageTwoTime"
              value={form.stageTwoTime}
              onChange={handleChange}
              placeholder="e.g., 180"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
            <small className="text-xs text-gray-400">
              Example: 3 minutes = 180 seconds
            </small>
          </div>

          {/* Stage Two Message */}
          <div className="mb-7">
            <label
              htmlFor="stageTwoMessage"
              className="block font-semibold text-sm mb-1"
            >
              Stage Two Message <span className="text-red-600">*</span>
            </label>
            <textarea
              name="stageTwoMessage"
              value={form.stageTwoMessage}
              onChange={handleChange}
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary px-5 py-2">
              {loading ? "Saving..." : "Save Settings"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-5 py-2 rounded-xl font-semibold bg-gray-200 text-gray-600"
            >
              Reset
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SessionSettings;
