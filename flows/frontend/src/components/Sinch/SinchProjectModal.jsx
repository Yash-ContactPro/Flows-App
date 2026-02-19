import React, { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const SinchProjectModal = ({ onSave, onCancel, project }) => {
  const [configProfileName, setConfigProfileName] = useState("");
  const [sinchProjectId, setSinchProjectId] = useState("");
  const [region, setRegion] = useState("");
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [isDefault, setIsDefault] = useState(false);
  const [errors, setErrors] = useState({});

  const isEdit = Boolean(project);

  /* ---------------- PREFILL FOR EDIT ---------------- */
  useEffect(() => {
    if (project) {
      setConfigProfileName(project.configProfileName || "");
      setSinchProjectId(project.sinchProjectId || "");
      setRegion(project.region || "");
      setKeyId(project.keyId || "");
      setKeySecret(project.keySecret || "");
      setIsDefault(Boolean(project.isDefault));
    } else {
      resetForm();
    }
  }, [project]);

  const resetForm = () => {
    setConfigProfileName("");
    setSinchProjectId("");
    setRegion("");
    setKeyId("");
    setKeySecret("");
    setIsDefault(false);
    setErrors({});
  };

  /* ---------------- SUBMIT ---------------- */
  const handleSubmit = () => {
    const newErrors = {};

    if (!configProfileName.trim()) newErrors.configProfileName = "Config Profile Name is required";
    if (!sinchProjectId.trim()) newErrors.sinchProjectId = "Sinch Project ID is required";
    if (!region.trim()) newErrors.region = "Region is required";
    if (!keyId.trim()) newErrors.keyId = "Key ID is required";
    if (!keySecret.trim()) newErrors.keySecret = "Key Secret is required";

    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      onSave({
        configProfileName,
        sinchProjectId,
        region,
        keyId,
        keySecret,
        isDefault,
      });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white border border-gray-300 rounded-xl shadow-2xl w-full max-w-lg p-6 animate-fadeIn">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">
          {isEdit ? "Edit Sinch Project" : "Add Sinch Project"}
        </h2>

        <div className="flex flex-col gap-4">
          {/* Config Profile Name */}
          <Field
            label="Configuration Profile Name"
            required
            value={configProfileName}
            onChange={setConfigProfileName}
            error={errors.configProfileName}
          />

          {/* Sinch Project ID */}
          <Field
            label="Sinch Project ID"
            required
            value={sinchProjectId}
            onChange={setSinchProjectId}
            error={errors.sinchProjectId}
          />

          {/* Region Dropdown */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Region <span className="text-red-500">*</span>
            </label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className={`h-10 px-3 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus:outline-none
                ${errors.region ? "border-red-500" : "border-gray-300"}`}
            >
              <option value="">Select region</option>
              <option value="EU">EU</option>
              <option value="US">US</option>
            </select>
            {errors.region && (
              <span className="text-xs text-red-500">{errors.region}</span>
            )}
          </div>

          {/* Key ID */}
          <Field
            label="Key ID"
            required
            value={keyId}
            onChange={setKeyId}
            error={errors.keyId}
          />

          {/* Key Secret */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Key Secret <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showSecret ? "text" : "password"}
                value={keySecret}
                onChange={(e) => setKeySecret(e.target.value)}
                className={`h-10 w-full px-3 pr-10 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus:outline-none
                  ${errors.keySecret ? "border-red-500" : "border-gray-300"}`}
                placeholder="Enter key secret"
              />
              <button
                type="button"
                className="absolute right-3 top-2.5 text-gray-500"
                onClick={() => setShowSecret(!showSecret)}
              >
                {showSecret ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {errors.keySecret && (
              <span className="text-xs text-red-500">{errors.keySecret}</span>
            )}
          </div>

          {/* ✅ Is it Default? as two buttons */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Is default profile? <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2 mt-1">
              <button
                type="button"
                onClick={() => setIsDefault(true)}
                className={`px-4 py-2 rounded-md border 
                  ${isDefault ? "bg-[#f2bd39] text-black border-[#f2bd39]" : "bg-white text-gray-700 border-gray-300"}
                  transition-colors`}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setIsDefault(false)}
                className={`px-4 py-2 rounded-md border 
                  ${!isDefault ? "bg-[#f2bd39] text-black border-[#f2bd39]" : "bg-white text-gray-700 border-gray-300"}
                  transition-colors`}
              >
                No
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={handleSubmit}
            className="bg-[#f2bd39] hover:bg-[#e0aa2f] px-4 py-2 rounded-md font-semibold"
          >
            {isEdit ? "Update" : "Add"}
          </button>
          <button
            onClick={onCancel}
            className="border border-gray-300 px-4 py-2 rounded-md hover:bg-gray-100"
          >
            Cancel
          </button>
        </div>
      </div>

      <style>
        {`
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(-8px) scale(0.98); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          .animate-fadeIn {
            animation: fadeIn 200ms ease-out forwards;
          }
        `}
      </style>
    </div>
  );
};

/* ---------------- REUSABLE FIELD ---------------- */
const Field = ({ label, required, value, onChange, error }) => (
  <div className="flex flex-col gap-1">
    <label className="text-sm font-medium text-gray-700">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-10 px-3 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus:outline-none
        ${error ? "border-red-500" : "border-gray-300"}`}
    />
    {error && <span className="text-xs text-red-500">{error}</span>}
  </div>
);

export default SinchProjectModal;
