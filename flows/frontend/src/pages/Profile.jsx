import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import API from "../utils/api";
import { useNavigate } from "react-router-dom";

const Profile = () => {
  const { user: authUser, setUser: setAuthUser, updateUser } = useAuth();
  const [isEditing, setIsEditing] = useState(false);

  // Initialize state with safe defaults
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [modal, setModal] = useState({
    open: false,
    message: "",
    success: false,
  });

  const navigate = useNavigate();

  // Update formData when authUser loads
  useEffect(() => {
    if (authUser) {
      setFormData({
        firstName: authUser.firstName || "",
        lastName: authUser.lastName || "",
        email: authUser.email || "",
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    }
  }, [authUser]);

  if (!authUser) return <p>Loading...</p>;

  // Safely get first letter
  const firstLetter = authUser.email
    ? authUser.email.charAt(0).toUpperCase()
    : "U";

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error for this field when user types
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (isEditing) {
      if (!formData.firstName?.trim())
        newErrors.firstName = "First name is required.";
    }

    // Password Validation
    if (
      formData.currentPassword ||
      formData.newPassword ||
      formData.confirmPassword
    ) {
      if (!formData.currentPassword) {
        newErrors.currentPassword = "Current password is required.";
      }

      if (!formData.newPassword) {
        newErrors.newPassword = "New password is required";
      } else if (formData.newPassword.length < 6) {
        newErrors.newPassword = "Password must be at least 6 characters.";
      }

      if (!formData.confirmPassword) {
        newErrors.confirmPassword = "Confirm password is required.";
      } else if (formData.newPassword !== formData.confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match.";
      }
    }

    return newErrors;
  };

  const handleSave = async () => {
    // 1. Run Validation
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});

    // 2. Helper to safely check if a field has changed
    const hasChanged = (currentVal, originalVal) => {
      const v1 = currentVal ? currentVal.trim() : "";
      const v2 = originalVal ? originalVal.trim() : "";
      return v1 !== v2;
    };

    // 3. Construct Payload
    const payload = {};

    if (hasChanged(formData.firstName, authUser.firstName)) {
      payload.firstName = formData.firstName.trim();
    }

    if (hasChanged(formData.lastName, authUser.lastName)) {
      payload.lastName = formData.lastName.trim();
    }

    if (hasChanged(formData.email, authUser.email)) {
      payload.email = formData.email.trim();
    }

    // Add password to payload ONLY if validation passed and fields are present
    if (formData.newPassword && formData.currentPassword) {
      payload.currentPassword = formData.currentPassword;
      payload.newPassword = formData.newPassword;
      payload.confirmPassword = formData.confirmPassword;
    }

    // 4. Debugging & Early Exit
    console.log("Payload to send:", payload);

    if (Object.keys(payload).length === 0) {
      // Nothing changed, just close edit mode
      setIsEditing(false);
      return;
    }

    // 5. API Call
    setLoading(true);
    try {
      const res = await API.put("/users/profile", payload);

      // setAuthUser((prev) => ({ ...prev, ...res.data.user }));

      // Ensure context updates relevant fields
      updateUser(res.data.user);

      setModal({
        open: true,
        message: "Profile updated successfully!",
        success: true,
      });

      setIsEditing(false);

      // Reset sensitive fields
      setFormData((prev) => ({
        ...prev,
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      }));
    } catch (err) {
      console.error("Profile Update Error:", err);
      setModal({
        open: true,
        message: err.response?.data?.message || "Failed to update profile.",
        success: false,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      firstName: authUser?.firstName || "",
      lastName: authUser?.lastName || "",
      email: authUser?.email || "",
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setErrors({});
    setIsEditing(false);
  };

  const fullName = (authUser.fullName || authUser.firstName || "")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());

  const initials = authUser.firstName
    ? `${authUser.firstName[0]}${authUser.lastName?.[0] || ""}`.toUpperCase()
    : "U";

  const handleModalClose = () => {
    setModal({ ...modal, open: false });
    if (modal.success) navigate("/");
  };

  return (
    <div className="page">
      <div className="header">
        <h1>My Profile</h1>
      </div>

      <section
        className="profile-card w-full bg-white shadow-md rounded-lg overflow-hidden mx-auto"
        style={{ display: "-webkit-inline-box" }}
      >
        {/* Avatar */}
        <div className="flex w-1/14 p-6 justify-center">
          <div className="avatar">{initials}</div>
        </div>

        {/* Details */}
        <div className="w-1/2 p-6 flex flex-col gap-6">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">{fullName}</h2>
            <p className="text-lg font-semibold text-gray-700">
              {authUser.email}
            </p>
          </div>

          {/* Editable Fields */}
          <div className="w-[27rem] flex flex-col gap-2">
            {/* FIRST NAME */}
            {isEditing && (
              <div>
                <div className="flex items-center gap-4">
                  <label className="w-[190px] font-semibold">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    placeholder="Enter first name"
                    value={formData.firstName}
                    onChange={handleInputChange}
                    className={`flex-1 border rounded-lg px-3 py-2 focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                      errors.firstName ? "border-red-500" : "border-yellow-400"
                    }`}
                  />
                </div>
                {errors.firstName && (
                  <p className="text-sm text-red-500 ml-[206px]">
                    {errors.firstName}
                  </p>
                )}
              </div>
            )}

            {/* LAST NAME */}
            {isEditing && (
              <div>
                <div className="flex items-center gap-4">
                  <label className="w-[190px] font-semibold">Last Name</label>
                  <input
                    type="text"
                    name="lastName"
                    placeholder="Enter last name"
                    value={formData.lastName}
                    onChange={handleInputChange}
                    className={`flex-1 border rounded-lg px-3 py-2 focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                      errors.lastName ? "border-red-500" : "border-yellow-400"
                    }`}
                  />
                </div>
                {errors.lastName && (
                  <p className="text-sm text-red-500 ml-[206px]">
                    {errors.lastName}
                  </p>
                )}
              </div>
            )}

            {/* Email */}
            <div className="flex items-center gap-4">
              <label className="w-[190px] font-semibold">Email</label>
              <input
                type="email"
                name="email"
                placeholder="Enter your E-mail address"
                value={formData.email}
                onChange={handleInputChange}
                disabled={!isEditing}
                className={`flex-1 border rounded-lg focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none px-3 py-2 ${
                  isEditing
                    ? "border-yellow-400"
                    : "bg-gray-100 cursor-not-allowed"
                }`}
              />
            </div>

            {/* Current Password */}
            {isEditing && (
              <div>
                <div className="flex items-center gap-4">
                  <label className="w-[190px] font-semibold">
                    Current Password{" "}
                    {(formData.currentPassword ||
                      formData.newPassword ||
                      formData.confirmPassword) && (
                      <span className="text-red-500">*</span>
                    )}
                  </label>
                  <input
                    type="password"
                    name="currentPassword"
                    placeholder="Enter Current Password"
                    value={formData.currentPassword}
                    onChange={handleInputChange}
                    className={`flex-1 border rounded-lg px-3 py-2 focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                      errors.currentPassword
                        ? "border-red-500"
                        : "border-yellow-400"
                    }`}
                  />
                </div>
                {errors.currentPassword && (
                  <p className="text-sm text-red-500 ml-[206px]">
                    {errors.currentPassword}
                  </p>
                )}
              </div>
            )}

            {/* New Password */}
            <div>
              <div className="flex items-center gap-4">
                <label className="w-[190px] font-semibold">
                  {!isEditing ? "Password" : "New Password"}{" "}
                  {isEditing &&
                    (formData.currentPassword ||
                      formData.newPassword ||
                      formData.confirmPassword) && (
                      <span className="text-red-500">*</span>
                    )}
                </label>
                <input
                  type="password"
                  name="newPassword"
                  placeholder="Enter New Password"
                  value={isEditing ? formData.newPassword : "********"}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  className={`flex-1 border rounded-lg px-3 py-2 focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                    errors.newPassword
                      ? "border-red-500"
                      : isEditing
                      ? "border-yellow-400"
                      : "bg-gray-100 cursor-not-allowed"
                  }`}
                />
              </div>
              {errors.newPassword && (
                <p className="text-sm text-red-500 ml-[206px]">
                  {errors.newPassword}
                </p>
              )}
            </div>

            {/* Confirm Password */}
            {isEditing && (
              <div>
                <div className="flex items-center gap-4">
                  <label className="w-[190px] font-semibold">
                    Confirm Password{" "}
                    {(formData.currentPassword ||
                      formData.newPassword ||
                      formData.confirmPassword) && (
                      <span className="text-red-500">*</span>
                    )}
                  </label>
                  <input
                    type="password"
                    name="confirmPassword"
                    placeholder="Enter Confirm Password"
                    value={formData.confirmPassword}
                    onChange={handleInputChange}
                    className={`flex-1 border rounded-lg px-3 py-2 focus:ring-2 focus:ring-[#f2bd39] focus-visible:outline-none ${
                      errors.confirmPassword
                        ? "border-red-500"
                        : "border-yellow-400"
                    }`}
                  />
                </div>
                {errors.confirmPassword && (
                  <p className="text-sm text-red-500 ml-[206px]">
                    {errors.confirmPassword}
                  </p>
                )}
              </div>
            )}

            {/* Buttons */}
            <div className="flex gap-2 mt-2 ml-[205px]">
              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="cursor-pointer profile-edit-btn"
                  style={{
                    backgroundColor: "#F2BD39",
                    padding: "8px 16px",
                    borderRadius: "8px",
                    fontWeight: "bold",
                  }}
                >
                  Edit
                </button>
              ) : (
                <>
                  <button
                    onClick={handleSave}
                    disabled={loading}
                    className="cursor-pointer profile-edit-btn"
                    style={{
                      backgroundColor: "#F2BD39",
                      padding: "8px 16px",
                      borderRadius: "8px",
                      fontWeight: "bold",
                    }}
                  >
                    {loading ? "Saving..." : "Save"}
                  </button>
                  <button
                    onClick={handleCancel}
                    disabled={loading}
                    className="bg-gray-300 px-4 py-2 rounded-lg font-semibold"
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modal */}
      {modal.open && (
        <div className="fixed inset-0 flex items-center justify-center backdrop-blur-sm z-50 bg-black/30">
          <div className="bg-white rounded-lg p-6 w-96 text-center shadow-lg">
            <p
              className={`text-lg font-medium mb-4 ${
                modal.success ? "text-green-600" : "text-red-600"
              }`}
              Fful
            >
              {modal.message}
            </p>
            <button
              onClick={handleModalClose}
              className="cursor-pointer bg-[#FFC700] text-white px-4 py-2 rounded hover:bg-[#e6b300] transition"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
