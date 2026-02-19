import React from "react";

const VARIANTS = {
  success: {
    container: "bg-white text-gray-700",
  },
  info: {
    container: "bg-white text-gray-700",
  },
  warning: {
    container: "bg-white text-gray-900",
  },
  danger: {
    container: "bg-white text-gray-700",
  },
};

const NotificationModal = ({
  isOpen,
  title = "Notification",
  message = "",
  variant = "info",
  onClose,
  autoClose = true,
  autoCloseTime = 1000,
}) => {
  // Auto-close effect
  React.useEffect(() => {
    if (isOpen && autoClose) {
      const timer = setTimeout(() => {
        onClose?.();
      }, autoCloseTime);

      return () => clearTimeout(timer);
    }
  }, [isOpen, autoClose, autoCloseTime, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/30 flex items-center justify-center z-50"
      role="alertdialog"
      aria-modal="true"
    >
      <div className="rounded-xl shadow-2xl w-full max-w-sm animate-slideIn">
        <div
          className={`rounded-lg p-4 flex flex-col gap-2 ${
            VARIANTS[variant]?.container || VARIANTS.info.container
          }`}
        >
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm">{message}</p>

          <div className="flex justify-end mt-3">
            <button
              onClick={onClose}
              className="border border-white/70 text-white px-3 py-1 rounded-md hover:bg-white/20 transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* Animation */}
      <style>
        {`
          @keyframes slideIn {
            from { opacity: 0; transform: translateY(-8px) scale(0.95); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          .animate-slideIn {
            animation: slideIn 200ms ease-out forwards;
          }
        `}
      </style>
    </div>
  );
};

export default NotificationModal;
