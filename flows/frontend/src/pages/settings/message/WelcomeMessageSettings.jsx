import React from 'react'

const WelcomeMessageSettings = () => {
  return (
    <div className="page">
       {/* Page Header */}
       <div className="mb-6">
         <h2 className="text-2xl font-bold mb-1">
           Welcome Message Template
        </h2>
    </div>
    </div>
  )
}

export default WelcomeMessageSettings







// import React, { useState } from "react";

// const saveWelcomeTemplate = async (settings) => {
//   return new Promise((resolve) => {
//     setTimeout(() => {
//       console.log("Welcome Template saved:", settings);
//       resolve({ success: true });
//     }, 1000);
//   });
// };

// const WelcomeMessageSettings = () => {
//   const [form, setForm] = useState({
//     EMAIL_SUBJECT: "",
//     WELCOME_MESSAGE: "",
//   });

//   const [loading, setLoading] = useState(false);
//   const [message, setMessage] = useState(null);

//   const handleChange = (e) => {
//     const { name, value } = e.target;
//     setForm((prev) => ({ ...prev, [name]: value }));
//   };

//   const handleReset = () => {
//     setForm({
//       EMAIL_SUBJECT: "",
//       WELCOME_MESSAGE: "",
//     });
//     setMessage(null);
//   };

//   const handleSave = async () => {
//     setLoading(true);
//     setMessage(null);

//     if (!form.EMAIL_SUBJECT || !form.WELCOME_MESSAGE) {
//       setMessage({ type: "error", text: "Please fill in all required fields." });
//       setLoading(false);
//       return;
//     }

//     try {
//       const res = await saveWelcomeTemplate(form);
//       if (res.success) {
//         setMessage({
//           type: "success",
//           text: "Welcome message template saved successfully!",
//         });
//       }
//     } catch {
//       setMessage({
//         type: "error",
//         text: "Failed to save welcome message template.",
//       });
//     } finally {
//       setLoading(false);
//     }
//   };

//   return (
//     <div className="page">
//       {/* Page Header */}
//       <div className="mb-6">
//         <h2 className="text-2xl font-bold mb-1">
//           Welcome Message Template
//         </h2>
//         <p className="text-sm text-gray-500">
//           Configure subject and email content sent when a user is added by admin.
//         </p>
//       </div>

//       {/* Card */}
//       <div className="card">
//         <h3 className="text-lg font-semibold mb-6 pb-3">
//           Email Template Configuration
//         </h3>

//         <form
//           onSubmit={(e) => {
//             e.preventDefault();
//             handleSave();
//           }}
//           noValidate
//         >
//           {/* Email Subject */}
//           <div className="mb-5">
//             <label
//               htmlFor="EMAIL_SUBJECT"
//               className="block font-semibold text-sm mb-1"
//             >
//               Email Subject
//             </label>
//             <input
//               id="EMAIL_SUBJECT"
//               type="text"
//               name="EMAIL_SUBJECT"
//               placeholder="{{EMAIL_SUBJECT}}"
//               value={form.EMAIL_SUBJECT}
//               onChange={handleChange}
//               className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none"
//             />
//           </div>

//           {/* Welcome Message */}
//           <div className="mb-3">
//             <label
//               htmlFor="WELCOME_MESSAGE"
//               className="block font-semibold text-sm mb-1"
//             >
//               Welcome Message
//             </label>
//             <textarea
//               id="WELCOME_MESSAGE"
//               name="WELCOME_MESSAGE"
//               placeholder="{{WELCOME_MESSAGE}}"
//               value={form.WELCOME_MESSAGE}
//               onChange={handleChange}
//               rows={8}
//               className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md resize-y focus:outline-none"
//             />
//           </div>

//           {/* Variables */}
//           <div className="text-xs text-gray-400 mb-6">
//             Available variables:{" "}
//             <strong>
//               {"{{USER_NAME}}"}, {"{{USER_EMAIL}}"}, {"{{TEMP_PASSWORD}}"}, {"{{LOGIN_URL}}"}
//             </strong>
//           </div>

//           {message && (
//             <div
//               className={`mb-4 font-semibold ${
//                 message.type === "success" ? "text-green-600" : "text-red-600"
//               }`}
//             >
//               {message.text}
//             </div>
//           )}

//           {/* Actions */}
//           <div className="flex gap-3">
//             <button
//               type="submit"
//               disabled={loading}
//               className="btn-primary"
//             >
//               {loading ? "Saving..." : "Save Settings"}
//             </button>

//             <button
//               type="button"
//               onClick={handleReset}
//               className="px-5 py-3 rounded-xl font-semibold bg-gray-200 text-gray-600"
//             >
//               Reset
//             </button>
//           </div>
//         </form>
//       </div>
//     </div>
//   );
// };

// export default WelcomeMessageSettings;
