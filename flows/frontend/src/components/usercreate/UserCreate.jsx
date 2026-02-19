import React, { useState, useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
import { ROLE_LABELS } from "../../utils/constants/roles";

const UserCreate = ({ onSave, onCancel, user, userAction, currentUser, roles }) => {
  // Form Fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");

  // Password State
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [autoGeneratePass, setAutoGeneratePass] = useState(false);

  const currentUserRole = currentUser?.role.name;
  console.log(currentUser);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (userAction === "add") {
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setRole("");
      setAutoGeneratePass(false);
    }

    if (userAction === "edit" && user) {
      setFirstName(user.firstName || "");
      setLastName(user.lastName || "");
      setEmail(user.email || "");
      setRole(user.role?.name || "restricted-user");
      setPassword("");
      setConfirmPassword("");
      setAutoGeneratePass(false);
    }
  }, [userAction, user]);

  const handleSubmit = () => {
    const newErrors = {};

    // Validation
    if (!firstName.trim()) newErrors.firstName = "First Name is required.";
   
    if (!email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = "Invalid email format.";
    }

    if (!role) newErrors.role = "Role is required.";

    if (userAction === "add" && !autoGeneratePass) {
      if (!password) newErrors.password = "Password is required.";
      if (password !== confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match.";
      }
    }

    if (userAction === "edit" && !autoGeneratePass && password) {
      if (password !== confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match.";
      }
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      const payload = {
        firstName,
        lastName,
        email,
        role,
        autoGeneratePassword: autoGeneratePass,
      };

      if (!autoGeneratePass && password) {
        payload.password = password;
      }
      // console.log(payload);
      onSave(payload);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white border border-gray-300 rounded-xl shadow-2xl w-full max-w-lg p-6 animate-fadeIn max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">
          {userAction === "edit" ? "Edit User" : "Create New User"}
        </h2>

        <div className="flex flex-col gap-4">
          {/* First & Last Name */}
          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1 w-full md:flex-1">
              <label className="text-sm font-medium text-gray-700">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className={`h-10 px-3 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                  errors.firstName ? "border-red-500" : "border-gray-300"
                }`}
                placeholder="Enter first name"
              />
              {errors.firstName && (
                <span className="text-xs text-red-500">{errors.firstName}</span>
              )}
            </div>

            <div className="flex flex-col gap-1 w-full md:flex-1">
              <label className="text-sm font-medium text-gray-700">
                Last Name
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className={`h-10 px-3 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                  errors.lastName ? "border-red-500" : "border-gray-300"
                }`}
                placeholder="Enter last name"
              />
              {errors.lastName && (
                <span className="text-xs text-red-500">{errors.lastName}</span>
              )}
            </div>
          </div>

          {/* Email */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`h-10 px-3 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                errors.email ? "border-red-500" : "border-gray-300"
              }`}
              placeholder="Enter email address"
            />
            {errors.email && (
              <span className="text-xs text-red-500">{errors.email}</span>
            )}
          </div>

          {/* Password Fields */}
          <div
            className={`flex flex-col gap-4 ${
              autoGeneratePass ? "opacity-50 pointer-events-none" : ""
            }`}
          >
            <div className="flex flex-col gap-1 relative">
              <label className="text-sm font-medium text-gray-700">
                Password{" "}
                {!autoGeneratePass && userAction === "add" && (
                  <span className="text-red-500">*</span>
                )}
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    userAction === "edit"
                      ? "Leave blank to keep current"
                      : "Enter password"
                  }
                  className={`h-10 w-full px-3 pr-10 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                    errors.password ? "border-red-500" : "border-gray-300"
                  }`}
                />
  
              </div>
              {errors.password && (
                <span className="text-xs text-red-500">{errors.password}</span>
              )}
            </div>

            {/* Confirm Password */}
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-gray-700">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`h-10 w-full px-3 pr-10 rounded-md border focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                    errors.confirmPassword
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                  placeholder="Enter confirm password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-gray-500"
                  tabIndex="-1" // Prevents tabbing to the eye icon itself
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.confirmPassword && (
                <span className="text-xs text-red-500">
                  {errors.confirmPassword}
                </span>
              )}
            </div>
          </div>

          {/* Auto Generate */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={autoGeneratePass}
              onChange={(e) => setAutoGeneratePass(e.target.checked)}
              className="w-4 h-4"
            />
            <span className="text-sm text-gray-700">
              Auto-generate password
            </span>
          </div>

          {/* Role */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Role <span className="text-red-500">*</span>
            </label>
          <select
  value={role}
  onChange={(e) => setRole(e.target.value)}
  className="h-10 px-3 rounded-md border border-gray-300"
>
  <option value="">Select a role</option>

  {roles
    .filter((r) => r.isActive) // only active roles
    .map((r) => (
      <option key={r.name} value={r.name}>
        {ROLE_LABELS[r.name]}
      </option>
    ))}
</select>
            {errors.role && (
              <span className="text-xs text-red-500">{errors.role}</span>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={handleSubmit}
            className="bg-[#f2bd39] cursor-pointer hover:bg-[#e0aa2f] text-gray-900 px-4 py-2 rounded-md transition font-semibold"
          >
            {userAction === "edit" ? "Update" : "Add"}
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

export default UserCreate;
