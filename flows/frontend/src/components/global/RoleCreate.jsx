import React, { useState, useEffect } from "react";

const RoleCreate = ({ onSave, onCancel, roleData, action }) => {
  // Form Fields
  const [name, setName] = useState("");
  const [label, setLabel] = useState("");
  const [permissions, setPermissions] = useState([]);
  const [errors, setErrors] = useState({});

  // Predefined permission options
  const PERMISSIONS = [
    "read-users",
    "write-users",
    "delete-users",
    "read-roles",
    "write-roles",
    "delete-roles",
    "manage-settings",
  ];

  useEffect(() => {
    if (action === "add") {
      setName("");
      setLabel("");
      setPermissions([]);
    } else if (action === "edit" && roleData) {
      setName(roleData.name || "");
      setLabel(roleData.label || "");
      setPermissions(roleData.permissions || []);
    }
  }, [action, roleData]);

  const handlePermissionToggle = (perm) => {
    setPermissions((prev) =>
      prev.includes(perm)
        ? prev.filter((p) => p !== perm)
        : [...prev, perm]
    );
  };

  const handleSubmit = () => {
    const newErrors = {};
    if (!name.trim()) newErrors.name = "Role identifier is required.";
    if (!label.trim()) newErrors.label = "Role label is required.";

    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      const payload = {
        name: name.trim(),
        label: label.trim(),
        permissions,
      };
      onSave(payload);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white border border-gray-300 rounded-xl shadow-2xl w-full max-w-lg p-6 animate-fadeIn max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">
          {action === "edit" ? "Edit Role" : "Create New Role"}
        </h2>

        <div className="flex flex-col gap-4">
          {/* Role Name */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Role Identifier <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`h-10 px-3 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                errors.name ? "border-red-500" : "border-gray-300"
              }`}
              placeholder="e.g., admin, power-user"
            />
            {errors.name && (
              <span className="text-xs text-red-500">{errors.name}</span>
            )}
          </div>

          {/* Role Label */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Role Label <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className={`h-10 px-3 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                errors.label ? "border-red-500" : "border-gray-300"
              }`}
              placeholder="e.g., Administrator, Power User"
            />
            {errors.label && (
              <span className="text-xs text-red-500">{errors.label}</span>
            )}
          </div>

          {/* Permissions */}
          <div className="flex flex-col gap-2 mt-2">
            <label className="text-sm font-medium text-gray-700">
              Permissions
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PERMISSIONS.map((perm) => (
                <label
                  key={perm}
                  className="flex items-center gap-2 border rounded-md px-3 py-2 cursor-pointer hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={permissions.includes(perm)}
                    onChange={() => handlePermissionToggle(perm)}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{perm}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={handleSubmit}
            className="bg-[#f2bd39] cursor-pointer hover:bg-[#e0aa2f] text-gray-900 px-4 py-2 rounded-md transition font-semibold"
          >
            {action === "edit" ? "Update" : "Add"}
          </button>
          <button
            onClick={onCancel}
            className="border border-gray-300 cursor-pointer text-gray-700 px-4 py-2 rounded-md hover:bg-gray-100 transition"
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

export default RoleCreate;
