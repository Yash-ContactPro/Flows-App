import React from "react";
import { Edit } from "lucide-react"; // Optional: Lucide icon for edit

const WelcomeMessageTemplate = ({ templateHtml, onEdit }) => {
  return (
    <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
      
      {/* Header with Edit Button */}
      <div className="flex justify-between items-center p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-100">
        <h3 className="text-lg font-semibold text-gray-700">Email Preview</h3>
        <button
          onClick={onEdit}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium text-sm transition-colors"
        >
          <Edit className="w-4 h-4" />
          Edit Template
        </button>
      </div>

      {/* Email Preview */}
      <div className="w-full h-96 overflow-auto bg-white">
        <iframe
          srcDoc={templateHtml}
          title="Email Preview"
          className="w-full h-full border-0 bg-white"
          sandbox="allow-same-origin"
        />
      </div>
    </div>
  );
};

export default WelcomeMessageTemplate;
