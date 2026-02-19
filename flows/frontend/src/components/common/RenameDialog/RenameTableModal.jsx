import React, { useState, useEffect } from "react";

const VARIANTS = {
  danger: {
    button: "bg-red-600 hover:bg-red-700 text-white",
  },
  warning: {
    button: "bg-[#f2bd39] hover:bg-[#e0aa2f] text-gray-900",
  },
  info: {
    button: "bg-blue-600 hover:bg-blue-700 text-white",
  },
};

const RenameTableModal = ({
  open,
  currentName = "",
  variant = "warning",
  onRename,
  onClose,
}) => {
  const [newName, setNewName] = useState(currentName);

  useEffect(() => {
    setNewName(currentName);
  }, [currentName, open]);

  if (!open) return null;

  const handleConfirm = () => {
    if (!newName.trim()) return; // Prevent empty names
    onRename(newName.trim());
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-gray-300 rounded-xl shadow-2xl w-full max-w-sm p-6 animate-fadeIn">
        <h2 className="text-xl font-semibold text-gray-900 mb-3">
          Rename Table
        </h2>

        <p className="text-gray-700 mb-4">
          Enter a new name for the table:
        </p>

        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="w-full border border-gray-300 rounded-md px-3 py-2 mb-6 focus:outline-none focus:ring-2 focus:ring-[#f2bd39]"
        />

        <div className="flex justify-end gap-3">
          <button
            onClick={handleConfirm}
            className={`cursor-pointer px-4 py-2 rounded-md transition font-semibold ${
              VARIANTS[variant]?.button || VARIANTS.warning.button
            }`}
          >
            Rename
          </button>

          <button
            onClick={onClose}
            className="border border-gray-300 cursor-pointer text-gray-700 px-4 py-2 rounded-md hover:bg-gray-100 transition"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* Animation */}
      <style>
        {`
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(-8px) scale(0.98); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          .animate-fadeIn {
            animation: fadeIn 150ms ease-out forwards;
          }
        `}
      </style>
    </div>
  );
};

export default RenameTableModal;
