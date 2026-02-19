// InsertRecordModal.jsx
import React, { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";

/* -------------------- AXIOS INSTANCE -------------------- */
const API = axios.create({
  baseURL: "/api/",
  headers: { "Content-Type": "application/json" },
});


/* -------------------- VALIDATORS -------------------- */
const validators = {
  text: (v) => (!isNaN(v) ? "Text cannot be numeric" : null),
  numeric: (v) => (v === "" || !isNaN(v) ? null : "Must be a number"),
  email: (v) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "Invalid email",
  url: (v) =>
    /^(https?:\/\/)?([\w\d-]+\.)+[\w]{2,}(\/.*)?$/i.test(v) ? null : "Invalid URL",
  phone: (v) => (v === "" || /^\+?\d{7,15}$/.test(v) ? null : "Invalid phone number"),
  timestamp: (v) =>
    v === "" || !isNaN(Date.parse(v)) ? null : "Invalid date/time",
  json: (v) => {
    if (v === "") return null;
    try {
      JSON.parse(v);
      return null;
    } catch {
      return "Invalid JSON";
    }
  },
  boolean: (v) =>
    v === "true" || v === "false" || v === true || v === false
      ? null
      : "Must be true or false",
};

/* -------------------- HELPERS -------------------- */
const formatLabel = (name = "") =>
  name
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const normalizeValue = (type, value) => {
  if (value === "" || value === null || value === undefined) return null;

  switch (type) {
    case "numeric":
      return Number(value);
    case "timestamp":
      return new Date(value);
    case "json":
      return JSON.parse(value);
    case "boolean":
      return value === "true" || value === true;
    default:
      return value;
  }
};

/* -------------------- COMPONENT -------------------- */
const InsertRecordModal = ({
  open,
  tableName,
  columns = [],
  onClose,
  onSuccess,
  initialData = {},
  recordId,
  mode = "insert",
}) => {
  const [formData, setFormData] = useState({});
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const modalRef = useRef(null);

  /* -------------------- INIT FORM -------------------- */
  useEffect(() => {
    if (!open) return;

    const data = {};
    columns.forEach((c) => {
      let value = "";

      if (mode === "edit") {
        const raw =
          initialData?.[c.name] ?? initialData?.documents?.[0]?.[c.name];

        if (raw !== undefined && raw !== null) {
          if (c.type === "timestamp") {
            const d = new Date(raw);
            if (!isNaN(d)) {
              const offset = d.getTimezoneOffset() * 60000;
              value = new Date(d - offset).toISOString().slice(0, 16);
            }
          } else if (c.type === "boolean") {
            value = String(raw);
          } else if (c.type === "json") {
            value = JSON.stringify(raw, null, 2);
          } else {
            value = raw;
          }
        }
      }

      data[c.name] = value ?? "";
    });

    setFormData(data);
    setErrors({});
  }, [open, columns, mode, initialData]);

  /* -------------------- CLOSE HANDLERS -------------------- */
  useEffect(() => {
    if (!open) return;

    const esc = (e) => e.key === "Escape" && onClose();
    const clickOutside = (e) =>
      modalRef.current && !modalRef.current.contains(e.target) && onClose();

    document.addEventListener("keydown", esc);
    document.addEventListener("mousedown", clickOutside);

    return () => {
      document.removeEventListener("keydown", esc);
      document.removeEventListener("mousedown", clickOutside);
    };
  }, [open, onClose]);

  /* -------------------- VALIDATION -------------------- */
  const validateField = useCallback((value, col) => {
    if (col.required && (value === "" || value === undefined)) {
      return "This field is required";
    }
    if (!col.required && (value === "" || value === undefined)) return null;

    const validator = validators[col.type];
    return validator ? validator(value) : null;
  }, []);

  const handleChange = useCallback(
    (col, value) => {
      setFormData((p) => ({ ...p, [col.name]: value }));
      setErrors((p) => ({ ...p, [col.name]: validateField(value, col) }));
    },
    [validateField]
  );

  /* -------------------- SUBMIT -------------------- */
  const handleSubmit = async () => {
    const nextErrors = {};
    const payload = {};

    columns.forEach((c) => {
      const value = formData[c.name];
      const error = validateField(value, c);
      if (error) nextErrors[c.name] = error;

      if (mode === "edit") {
        // For edit, include all fields; empty optional fields are null
        payload[c.name] = normalizeValue(c.type, value);
      } else {
        // For insert, include required fields or optional fields with value
        if (c.required || (value !== "" && value !== null && value !== undefined)) {
          payload[c.name] = normalizeValue(c.type, value);
        }
      }
    });

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    try {
      const headers = { "x-api-key": import.meta.env.VITE_INTERNAL_API_KEY || window.APP_CONFIG.VITE_INTERNAL_API_KEY };

      if (mode === "edit") {
        await API.put(`/tables/${tableName}/records/${recordId}`, payload, {
          headers,
        });
      } else {
        await API.post(`/tables/${tableName}/records`, payload, { headers });
      }

      toast.success("Record saved successfully!");
      onSuccess?.();
      onClose();
    } catch (err) {
      console.error("Insert record failed", err);
      toast.error(err.response?.data?.message || "Server error. Could not save record.");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  /* -------------------- UI -------------------- */
  return (
    <div className="fixed top-0 left-0 w-screen h-screen bg-black/40 flex items-center justify-center z-[9999]">
      <div
        ref={modalRef}
        className="bg-white w-full max-w-lg rounded-xl mt-24 flex flex-col max-h-[70vh]"
      >
        <h3 className="text-lg font-semibold mb-4 px-6 pt-6">
          {mode === "edit" ? "Edit Record" : "Insert Record"}
        </h3>

        <div className="grid grid-cols-2 gap-4 px-6 overflow-y-auto flex-1">
          {columns.map((c) => (
            <div key={c.name}>
              <label className="text-sm font-medium">
                {formatLabel(c.name)}
                {c.required && <span className="text-red-500 ml-1">*</span>}
              </label>

              {c.type === "boolean" ? (
                <select
                  value={formData[c.name]}
                  onChange={(e) => handleChange(c, e.target.value)}
                  className={`border px-3 py-2 rounded w-full ${
                    errors[c.name] ? "border-red-500" : ""
                  }`}
                >
                  <option value="">Select</option>
                  <option value="true">True</option>
                  <option value="false">False</option>
                </select>
              ) : c.type === "json" ? (
                <textarea
                  rows={4}
                  value={formData[c.name]}
                  onChange={(e) => handleChange(c, e.target.value)}
                  className={`border px-3 py-2 rounded w-full ${
                    errors[c.name] ? "border-red-500" : ""
                  }`}
                />
              ) : (
                <input
                  type={
                    c.type === "numeric"
                      ? "number"
                      : c.type === "timestamp"
                      ? "datetime-local"
                      : "text"
                  }
                  value={formData[c.name]}
                  onChange={(e) => handleChange(c, e.target.value)}
                  className={`border px-3 py-2 rounded w-full ${
                    errors[c.name] ? "border-red-500" : ""
                  }`}
                />
              )}

              {errors[c.name] && (
                <p className="text-xs text-red-500">{errors[c.name]}</p>
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 px-6 py-4">
          <button onClick={onClose} className="border px-4 py-2 rounded">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="bg-[#f2bd39] px-4 py-2 rounded font-semibold"
          >
            {loading ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default InsertRecordModal;
