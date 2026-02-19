import React, { useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import API from "../../../utils/api.js";

const WelcomeMessageEmailSettings = () => {
  const [form, setForm] = useState({
    EMAIL_SUBJECT: "",
    BODY: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [usedVariables, setUsedVariables] = useState([]);

  const subjectRef = useRef(null);
  const messageRef = useRef(null);

  const variables = [
    "{{USER_NAME}}",
    "{{USER_EMAIL}}",
    "{{TEMP_PASSWORD}}",
    "{{LOGIN_URL}}",
    "{{SITE_NAME}}",
    "{{SUPPORT_EMAIL}}",
  ];

  // Load existing template on mount
  useEffect(() => {
    const fetchTemplate = async () => {
      try {
        const { data } = await API.get("templates/getTemplate/welcome");
        if (data.success && data.data) {
          setForm({
            EMAIL_SUBJECT: data.data.subject || "",
            BODY: data.data.body || "",
          });
          setUsedVariables(data.data.variables || []);
        }
      } catch (err) {
        console.error("Failed to fetch template", err);
      }
    };

    fetchTemplate();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    setForm({
      EMAIL_SUBJECT: "",
      BODY: "",
    });
    setUsedVariables([]);
    setMessage(null);
  };

  const handleSave = async () => {
    setLoading(true);
    setMessage(null);

    if (!form.EMAIL_SUBJECT || !form.BODY) {
      setMessage({
        type: "error",
        text: "Please fill in all required fields.",
      });
      toast.error("Please fill in all required fields.")
      setLoading(false);
      return;
    }

    try {
      const templateData = {
        KEY: "welcome",
        EMAIL_SUBJECT: form.EMAIL_SUBJECT,
        BODY: form.BODY,
        VARIABLES: usedVariables,
      };

      const { data } = await API.post(
        "templates/saveTemplate",
        templateData
      );

      if (data.success) {
        setMessage({
          type: "success",
          text: "Welcome message template saved successfully!",
        });
        toast.success("Welcome message template saved successfully!");


        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({
          type: "error",
          text: data.message || "Failed to save template.",
        });
      }
    } catch (error) {
      setMessage({ type: "error", text: "Server error. Please try again." });
      toast.error("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const insertVariable = (variable, field) => {
    const ref = field === "subject" ? subjectRef.current : messageRef.current;
    if (!ref) return;

    const startPos = ref.selectionStart;
    const endPos = ref.selectionEnd;
    const currentText =
      form[field === "subject" ? "EMAIL_SUBJECT" : "BODY"];
    const updatedText =
      currentText.slice(0, startPos) + variable + currentText.slice(endPos);

    setForm((prev) => ({
      ...prev,
      [field === "subject" ? "EMAIL_SUBJECT" : "BODY"]: updatedText,
    }));

    if (!usedVariables.includes(variable))
      setUsedVariables((prev) => [...prev, variable]);

    setTimeout(() => {
      ref.selectionStart = ref.selectionEnd = startPos + variable.length;
      ref.focus();
    }, 0);
  };

  return (
    <div className="page">
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1">Welcome Email Template</h2>
        <p className="text-sm text-gray-500">
          Configure the subject and email content sent when a user is created.
        </p>
      </div>

    

      <div className="card">
        <h3 className="text-lg font-semibold mb-6 pb-3">
          Email Template Configuration
        </h3>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          noValidate
        >
          <div className="mb-5">
            <label
              htmlFor="EMAIL_SUBJECT"
              className="block font-semibold text-sm mb-1"
            >
              Email Subject <span className="text-red-600">*</span>
            </label>
            <input
              ref={subjectRef}
              id="EMAIL_SUBJECT"
              type="text"
              name="EMAIL_SUBJECT"
              placeholder="EMAIL_SUBJECT"
              value={form.EMAIL_SUBJECT}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
            />
          </div>

          <div className="mb-3">
            <label
              htmlFor="BODY"
              className="block font-semibold text-sm mb-1"
            >
              Welcome Message <span className="text-red-600">*</span>
            </label>
            <textarea
              ref={messageRef}
              id="BODY"
              name="BODY"
              placeholder="BODY"
              value={form.BODY}
              onChange={handleChange}
              rows={8}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md resize-y focus:outline-none"
            />
            <div className="text-xs text-gray-400 mt-1">
              Insert variable:{" "}
              {variables.map((v) => (
                <button
                  key={v}
                  type="button"
                  className="px-2 py-1 mr-2 mb-1 bg-gray-200 rounded text-xs"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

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

export default WelcomeMessageEmailSettings;
