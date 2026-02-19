import React from "react";
import parse from 'html-react-parser'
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

const ConfirmDialog = ({
  isOpen,
  title = "Confirm Action",
  message = "Are you sure you want to proceed?",
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "warning",
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-gray-300 rounded-xl shadow-2xl w-full max-w-sm p-6 animate-fadeIn">
        <h2 className="text-xl font-semibold text-gray-900 mb-3">
          {title}
        </h2>

        <p className="text-gray-700 mb-6">{parse(message)}</p>

        <div className="flex justify-end gap-3">
          <button
            onClick={onConfirm}
            className={`cursor-pointer px-4 py-2 rounded-md transition font-semibold ${
              VARIANTS[variant]?.button || VARIANTS.warning.button
            }`}
          >
            {confirmText}
          </button>

          <button
            onClick={onCancel}
            className="border border-gray-300 cursor-pointer text-gray-700 px-4 py-2 rounded-md hover:bg-gray-100 transition"
          >
            {cancelText}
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

export default ConfirmDialog;
