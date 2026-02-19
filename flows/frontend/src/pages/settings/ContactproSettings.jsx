import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Plus, Trash, Eye, EyeOff } from "lucide-react";
import API from "../../utils/api.js"; // Axios instance
import { Send, CloudUpload } from "lucide-react";

const ContactproSettings = () => {
  const initialForm = {
    HOST: "",
    PROJECT_ID: "",
    CONV_API_TOKEN: "",
    QUEUES: [],
    SENDING_CONV_API_TOKEN: "",
    RECEIVING_WEBHOOK_URL: "",
    RECEIVING_KEY: "",
    RECEIVING_SECRET: "",
    EVENTS_WEBHOOK_URL: "",
    EVENTS_KEY: "",
    EVENTS_SECRET: "",
  };

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [channels, setChannels] = useState([]);
  const [queuesInputs, setQueuesInputs] = useState([
    { name: "", id: "", channelId: "", channelName: "" },
  ]);
  const [showPassword, setShowPassword] = useState({
    CONV_API_TOKEN: false,
    SENDING_CONV_API_TOKEN: false,
    RECEIVING_SECRET: false,
    EVENTS_SECRET: false,
  });
  const [errors, setErrors] = useState({});

  // ----------------------
  // Load existing settings
  // ----------------------
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await API.get("/settings/contact-pro");
        if (res.data?.data) {
          const data = res.data.data;
          setForm((prev) => ({ ...prev, ...data }));
          if (data.QUEUES && data.QUEUES.length > 0)
            setQueuesInputs(data.QUEUES);
        }
      } catch (err) {
        console.error("Failed to fetch Contact PRO settings", err);
        toast.error("Failed to load settings.");
      }
    };

    const fetchChannels = async () => {
      try {
        const res = await API.get("/channels");
        if (res.data?.success && Array.isArray(res.data.data)) {
          setChannels(res.data.data);
        }
      } catch (err) {
        console.error("Failed to fetch channels", err);
        toast.error("Failed to load channels.");
      }
    };

    fetchSettings();
    fetchChannels();
  }, []);

  // ----------------------
  // Form handlers
  // ----------------------
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleQueueChange = (index, field, value) => {
    const updated = [...queuesInputs];
    updated[index][field] = value;
    setQueuesInputs(updated);
  };

  const addQueueRow = () =>
    setQueuesInputs((prev) => [
      ...prev,
      { name: "", id: "", channelId: "", channelName: "" },
    ]);
  const removeQueueRow = (index) => {
    if (queuesInputs.length === 1) return;
    setQueuesInputs(queuesInputs.filter((_, i) => i !== index));
  };

  const togglePassword = (field) =>
    setShowPassword((prev) => ({ ...prev, [field]: !prev[field] }));

  const handleReset = () => {
    setForm(initialForm);
    setQueuesInputs([{ name: "", id: "", channelId: "", channelName: "" }]);
    setErrors({});
  };

  const handleDeleteQueue = async (index) => {
    const queue = queuesInputs[index];
    if (!queue._id) {
      removeQueueRow(index);
      return;
    }
    try {
      const res = await API.delete(`/settings/contact-pro/queue/${queue._id}`);
      if (res.data?.success) {
        toast.success("Queue deleted successfully!");
        removeQueueRow(index);
      } else {
        toast.error(res.data?.message || "Failed to delete queue.");
      }
    } catch (err) {
      console.error("Failed to delete queue", err);
      toast.error(
        err.response?.data?.message || "Server error. Please try again."
      );
    }
  };

  // ----------------------
  // Validation
  // ----------------------
  const validate = () => {
    const newErrors = {};

    // Tenant details
    if (!form.HOST) newErrors.HOST = "Host is required";
    else if (!/^https?:\/\/.+/.test(form.HOST)) newErrors.HOST = "Invalid URL";

    if (!form.PROJECT_ID) newErrors.PROJECT_ID = "Project ID is required";
    if (!form.CONV_API_TOKEN)
      newErrors.CONV_API_TOKEN = "ConvAPI token is required";

    // Queues
    queuesInputs.forEach((q, idx) => {
      if (!q.name) newErrors[`queueName_${idx}`] = "Queue name required";
      if (!q.id) newErrors[`queueId_${idx}`] = "Queue ID required";
    });

    // Sending
    if (!form.SENDING_CONV_API_TOKEN)
      newErrors.SENDING_CONV_API_TOKEN = "Sending ConvAPI token is required";

    // Receiving
    if (!form.RECEIVING_WEBHOOK_URL)
      newErrors.RECEIVING_WEBHOOK_URL = "Webhook URL required";
    else if (!/^https?:\/\/.+/.test(form.RECEIVING_WEBHOOK_URL))
      newErrors.RECEIVING_WEBHOOK_URL = "Invalid URL";

    if (!form.RECEIVING_KEY)
      newErrors.RECEIVING_KEY = "Receiving key is required";
    if (!form.RECEIVING_SECRET)
      newErrors.RECEIVING_SECRET = "Receiving secret is required";

    // Events
    if (!form.EVENTS_WEBHOOK_URL)
      newErrors.EVENTS_WEBHOOK_URL = "Events webhook required";
    else if (!/^https?:\/\/.+/.test(form.EVENTS_WEBHOOK_URL))
      newErrors.EVENTS_WEBHOOK_URL = "Invalid URL";

    if (!form.EVENTS_KEY) newErrors.EVENTS_KEY = "Events key is required";
    if (!form.EVENTS_SECRET)
      newErrors.EVENTS_SECRET = "Events secret is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ----------------------
  // Save
  // ----------------------
  const handleSave = async () => {
    if (!validate()) {
      toast.error("Please fix the errors before saving");
      return;
    }

    setLoading(true);
    const payload = { ...form, QUEUES: queuesInputs };

    try {
      const res = await API.post("/settings/contact-pro", payload);
      if (res.data?.success) {
        toast.success(res.data.message || "Settings saved successfully!");
      } else {
        toast.error(res.data?.message || "Failed to save settings.");
      }
    } catch (err) {
      console.error("Failed to save settings", err);
      toast.error(
        err.response?.data?.message || "Server error. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // ----------------------
  // Render
  // ----------------------
  return (
    <div className="page">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1">CPro Settings</h2>
        <p className="text-sm text-gray-500">
          Configure CPro integration for your account.
        </p>
      </div>

      {/* TENANT DETAILS */}
      <div className="card mb-6 p-6 border rounded-md">
        <h3 className="text-lg font-semibold mb-6 pb-3 border-b border-gray-200">
          Tenant Details
        </h3>
        <div className="block grid-cols-1 md:grid-cols-2 border-b border-gray-200 gap-5 mb-5">
          {/* Host */}
          <div>
            <label className="block font-semibold text-sm mb-2">Host</label>
            <input
              type="text"
              name="HOST"
              value={form.HOST}
              onChange={handleChange}
              placeholder="Enter host (https://example.com)"
              className={`w-[28%] px-3 py-2 text-sm border rounded-md focus:outline-none ${
                errors.HOST ? "border-red-500" : "border-gray-300"
              }`}
            />
            {errors.HOST && (
              <p className="text-xs text-red-500 mt-1">{errors.HOST}</p>
            )}
          </div>

          {/* Project ID */}
          <div>
            <label className="block font-semibold text-sm my-2">
              Project ID
            </label>
            <input
              type="text"
              name="PROJECT_ID"
              value={form.PROJECT_ID}
              onChange={handleChange}
              placeholder="Enter project ID"
              className={`w-[28%] px-3 py-2 text-sm border rounded-md focus:outline-none ${
                errors.PROJECT_ID ? "border-red-500" : "border-gray-300"
              }`}
            />
            {errors.PROJECT_ID && (
              <p className="text-xs text-red-500 mt-1">{errors.PROJECT_ID}</p>
            )}
          </div>

          {/* Conv API Token */}
          <div className="relative mb-5 w-[28%]">
            <label className="block font-semibold text-sm my-2">
              ConvAPI Token
            </label>
            <input
              type={showPassword.CONV_API_TOKEN ? "text" : "password"}
              name="CONV_API_TOKEN"
              value={form.CONV_API_TOKEN}
              onChange={handleChange}
              placeholder="Enter ConvAPI token"
              className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none pr-10 ${
                errors.CONV_API_TOKEN ? "border-red-500" : "border-gray-300"
              }`}
            />
            <button
              type="button"
              onClick={() => togglePassword("CONV_API_TOKEN")}
              className="absolute right-2 top-[40px] text-gray-400"
            >
              {showPassword.CONV_API_TOKEN ? (
                <EyeOff size={16} />
              ) : (
                <Eye size={16} />
              )}
            </button>
            {errors.CONV_API_TOKEN && (
              <p className="text-xs text-red-500 mt-1">
                {errors.CONV_API_TOKEN}
              </p>
            )}
          </div>
        </div>

        {/* Queues */}
        <div className="mt-1 w-[60%]">
          <h3 className="text-lg font-semibold mb-6 pb-2 border-gray-300">
            Queues
          </h3>

          <div className="bg-gray-50 border border-gray-300  rounded-xl p-4">
            {queuesInputs.map((queue, index) => (
              <div
                key={index}
                className="flex items-center gap-3 mb-3 bg-white p-3 rounded-lg border border-gray-300 "
              >
                {/* Queue Name */}
                <input
                  type="text"
                  placeholder="Queue Name"
                  value={queue.name}
                  onChange={(e) =>
                    handleQueueChange(index, "name", e.target.value)
                  }
                  className={`w-[22%] px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none ${
                    errors[`queueName_${index}`]
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                />

                {/* Queue ID (bigger) */}
                <input
                  type="text"
                  placeholder="Queue ID"
                  value={queue.id}
                  onChange={(e) =>
                    handleQueueChange(index, "id", e.target.value)
                  }
                  className={`w-[49%] px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none ${
                    errors[`queueId_${index}`]
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                />

                {/* Channel */}
                <select
                  value={queue.channelId || ""}
                  onChange={(e) => {
                    const selectedChannel = channels.find(
                      (c) => c._id === e.target.value
                    );
                    handleQueueChange(index, "channelId", e.target.value);
                    handleQueueChange(
                      index,
                      "channelName",
                      selectedChannel?.name || ""
                    );
                  }}
                  className="w-[20%] h-[37.8px] px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
                >
                  <option value="" disabled>
                    Select Channel
                  </option>
                  {channels.map((channel) => (
                    <option key={channel._id} value={channel._id}>
                      {channel.name}
                    </option>
                  ))}
                </select>

                {/* Delete */}
                <button
                  type="button"
                  onClick={() => handleDeleteQueue(index)}
                  className="ml-auto bg-red-500 hover:bg-red-600 text-white p-2 rounded-md  hover:cursor-pointer"
                  title="Delete Queue"
                >
                  <Trash size={16} />
                </button>
              </div>
            ))}

            {/* Add New Queue */}
            <button
              type="button"
              onClick={addQueueRow}
              className="w-full mt-2 py-3 text-sm text-[black] font-bold border-2 border-dotted border-gray-300 rounded-lg hover:bg-[#f2bd39] hover:cursor-pointer"
            >
              + Add New Queue
            </button>
          </div>
        </div>
      </div>

      {/* AUTHENTICATION DETAILS */}
      {/* <div className="card mb-6 p-6 border rounded-md">
        <h3 className="text-lg font-semibold mb-6 pb-3 border-b border-gray-200">
          Authentication Details
        </h3> */}

      {/* Receiving */}
      <div className="card mb-6 p-6 border rounded-xl">
        <h3 className="text-lg font-semibold mb-6 pb-3 border-b border-gray-200">
          Authentication Details
        </h3>

        {/* ================= Sending ================= */}
        <div className="mb-6 w-[60%] mt-3">
          <div className="bg-gray-50 border border-gray-300 rounded-xl p-4">
            <div className="flex items-start gap-3 border-b border-gray-300 pb-1 ">
              {/* Icon */}
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#f2bd39] text-white">
                <Send size={18} />
              </div>
              <div>
                <h4 className="font-semibold text-sm">Sending</h4>
                <p className="text-xs text-gray-400 mb-2">From Flows To CPro</p>
              </div>
            </div>
            <div className="relative w-[100%]">
              <label className="block font-semibold pt-3 text-sm mb-2">
                ConvAPI Token
              </label>

              <input
                type={showPassword.SENDING_CONV_API_TOKEN ? "text" : "password"}
                name="SENDING_CONV_API_TOKEN"
                value={form.SENDING_CONV_API_TOKEN}
                onChange={handleChange}
                placeholder="Enter sending ConvAPI token"
                className={`w-full px-3 py-2 text-sm border bg-white rounded-md focus:outline-none pr-10 ${
                  errors.SENDING_CONV_API_TOKEN
                    ? "border-red-500"
                    : "border-gray-300"
                }`}
              />

              <button
                type="button"
                onClick={() => togglePassword("SENDING_CONV_API_TOKEN")}
                className="absolute right-2 top-[50px] text-gray-400"
              >
                {showPassword.SENDING_CONV_API_TOKEN ? (
                  <EyeOff size={16} />
                ) : (
                  <Eye size={16} />
                )}
              </button>

              {errors.SENDING_CONV_API_TOKEN && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.SENDING_CONV_API_TOKEN}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ================= Receiving ================= */}
        <div>
          <div className="bg-gray-50 border border-gray-300 w-[60%] rounded-xl p-4">
            <div className="flex items-start gap-3 border-b border-gray-300 pb-3 mb-4">
              {/* Icon */}
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-green-600 text-white">
                <CloudUpload size={18} />
              </div>

              {/* Title */}
              <div>
                <h4 className="font-semibold text-sm">Receiving</h4>
                <p className="text-xs text-gray-400">From CPro To Flows</p>
              </div>
            </div>
            <div className="block gap-5 flex-wrap">
              {/* Webhook URL */}
              <div className="w-[100%] ">
                <label className="block font-semibold pt-3 text-sm mb-2">
                  Webhook URL
                </label>
                <input
                  type="text"
                  name="RECEIVING_WEBHOOK_URL"
                  value={form.RECEIVING_WEBHOOK_URL}
                  onChange={handleChange}
                  placeholder="Enter receiving webhook URL"
                  className={`w-full px-3 py-2 text-sm border bg-white rounded-md focus:outline-none ${
                    errors.RECEIVING_WEBHOOK_URL
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                />
                {errors.RECEIVING_WEBHOOK_URL && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.RECEIVING_WEBHOOK_URL}
                  </p>
                )}
              </div>

              {/* Key */}
              <div className="w-[100%] mt-3">
                <label className="block font-semibold text-sm mb-2">Key</label>
                <input
                  type="text"
                  name="RECEIVING_KEY"
                  value={form.RECEIVING_KEY}
                  onChange={handleChange}
                  placeholder="Enter receiving key"
                  className={`w-full px-3 py-2 text-sm border bg-white rounded-md focus:outline-none ${
                    errors.RECEIVING_KEY ? "border-red-500" : "border-gray-300"
                  }`}
                />
                {errors.RECEIVING_KEY && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.RECEIVING_KEY}
                  </p>
                )}
              </div>

              {/* Secret */}
              <div className="relative w-[100%] mt-3">
                <label className="block font-semibold text-sm mb-2">
                  Secret
                </label>
                <input
                  type={showPassword.RECEIVING_SECRET ? "text" : "password"}
                  name="RECEIVING_SECRET"
                  value={form.RECEIVING_SECRET}
                  onChange={handleChange}
                  placeholder="Enter receiving secret"
                  className={`w-full px-3 py-2 text-sm border bg-white rounded-md focus:outline-none pr-10 ${
                    errors.RECEIVING_SECRET
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => togglePassword("RECEIVING_SECRET")}
                  className="absolute right-2 top-[38px] text-gray-400"
                >
                  {showPassword.RECEIVING_SECRET ? (
                    <EyeOff size={16} />
                  ) : (
                    <Eye size={16} />
                  )}
                </button>

                {errors.RECEIVING_SECRET && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.RECEIVING_SECRET}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* </div> */}

      {/* EVENTS HANDLING */}
      <div className="card mb-6 p-6 border rounded-md">
        <h3 className="text-lg font-semibold mb-6 pb-3 border-b border-gray-200">
          Events Handling
        </h3>
        <div className="block grid-cols-1 md:grid-cols-3 gap-5 mb-5">
          <div>
            <label className="block font-semibold text-sm mb-2">
              Webhook URL
            </label>
            <input
              type="text"
              name="EVENTS_WEBHOOK_URL"
              value={form.EVENTS_WEBHOOK_URL}
              onChange={handleChange}
              placeholder="Enter events webhook URL"
              className={`w-[28%] px-3 py-2 text-sm border rounded-md focus:outline-none ${
                errors.EVENTS_WEBHOOK_URL ? "border-red-500" : "border-gray-300"
              }`}
            />
            {errors.EVENTS_WEBHOOK_URL && (
              <p className="text-xs text-red-500 mt-1">
                {errors.EVENTS_WEBHOOK_URL}
              </p>
            )}
          </div>
          <div>
            <label className="block font-semibold text-sm my-2">Key</label>
            <input
              type="text"
              name="EVENTS_KEY"
              value={form.EVENTS_KEY}
              onChange={handleChange}
              placeholder="Enter events key"
              className={`w-[28%] px-3 py-2 text-sm border rounded-md focus:outline-none ${
                errors.EVENTS_KEY ? "border-red-500" : "border-gray-300"
              }`}
            />
            {errors.EVENTS_KEY && (
              <p className="text-xs text-red-500 mt-1">{errors.EVENTS_KEY}</p>
            )}
          </div>
          <div className="relative  mb-5 w-[28%]">
            <label className="block font-semibold text-sm my-2">Secret</label>
            <input
              type={showPassword.EVENTS_SECRET ? "text" : "password"}
              name="EVENTS_SECRET"
              value={form.EVENTS_SECRET}
              onChange={handleChange}
              placeholder="Enter events secret"
              className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none pr-10 ${
                errors.EVENTS_SECRET ? "border-red-500" : "border-gray-300"
              }`}
            />
            <button
              type="button"
              onClick={() => togglePassword("EVENTS_SECRET")}
              className="absolute right-2 top-[40px] text-gray-400"
            >
              {showPassword.EVENTS_SECRET ? (
                <EyeOff size={16} />
              ) : (
                <Eye size={16} />
              )}
            </button>
            {errors.EVENTS_SECRET && (
              <p className="text-xs text-red-500 mt-1">
                {errors.EVENTS_SECRET}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Buttons */}
      <div className="flex gap-3 mb-6">
        <button
          type="button"
          onClick={handleSave}
          disabled={loading}
          className="btn-primary px-5 py-2"
        >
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
    </div>
  );
};

export default ContactproSettings;
