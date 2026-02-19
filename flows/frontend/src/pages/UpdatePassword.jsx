import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom"; // For redirection
import { Eye, EyeOff, Lock, Loader2 } from "lucide-react";
import { toast, ToastContainer } from "react-toastify";
import API from "../utils/api";
import { useAuth } from "../context/AuthContext";

export default function UpdatePassword() {
  const { user, setUser } = useAuth();
  console.log("USer");
  console.log(user);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  // Redirect guard
  useEffect(() => {
    if (!user) return;

    // If password already updated → kick out
    if (user.mustChangePassword === false) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // --- Submission Logic ---
  const onSubmit = async (data) => {
    setLoading(true);
    try {
      // Ensure this matches your backend route
      const response = await API.put(
        "/users/update-password",
        {
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        },
        { withCredentials: true }
      );

      if (response.data.success) {
        setUser((prevUser) => ({
          ...prevUser,
          mustChangePassword: response.data.mustChangePassword,
        }));

        toast.success("Password updated successfully!");

        // Redirect to homepage after a short delay
        setTimeout(() => {
          navigate('/');
        }, 1200);
      }
    } catch (err) {
      const errorMsg =
        err.response?.data?.message || "Failed to update password";
      toast.error(errorMsg);
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const newPasswordValue = watch("newPassword");

  return (
    <>
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl p-8 w-full max-w-lg border border-gray-200">
          {/* Header Section */}
          <div className="text-center mb-6">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Change Your Password
            </h1>
            <p className="text-gray-500 text-sm">
              For security reasons, you are required to change your password
              before continuing.
            </p>
          </div>

          {/* Info Alert Box */}
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-8 flex gap-3">
            <Lock className="text-orange-500 shrink-0" size={20} />
            <p className="text-orange-800 text-sm font-medium">
              This is your first login. Please create a new password to secure
              your account.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Current Password */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Current Password
              </label>
              <input
                {...register("currentPassword", {
                  required: "Current password is required",
                })}
                type="password"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#f2bd39] focus:outline-none placeholder-gray-400 transition-all"
                placeholder="Enter current password"
              />
              {errors.currentPassword && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.currentPassword.message}
                </p>
              )}
            </div>

            {/* New Password */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                New Password
              </label>
              <div className="relative">
                <input
                  {...register("newPassword", {
                    required: "New password is required",
                    minLength: {
                      value: 6,
                      message: "Password must be at least 6 characters",
                    },
                  })}
                  type={showNew ? "text" : "password"}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#f2bd39] focus:outline-none placeholder-gray-400 transition-all pr-12"
                  placeholder="Enter new password"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-800 hover:text-black"
                >
                  {showNew ? <EyeOff size={22} /> : <Eye size={22} />}
                </button>
              </div>
              {errors.newPassword && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.newPassword.message}
                </p>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  {...register("confirmPassword", {
                    required: "Please re-enter your new password",
                    validate: (val) =>
                      val === newPasswordValue || "Passwords do not match",
                  })}
                  type={showConfirm ? "text" : "password"}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#f2bd39] focus:outline-none placeholder-gray-400 transition-all pr-12"
                  placeholder="Re-enter new password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-800 hover:text-black"
                >
                  {showConfirm ? <EyeOff size={22} /> : <Eye size={22} />}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <p className="text-sm text-gray-500 leading-relaxed">
              Password must be at least 6 characters long.
            </p>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full py-4 bg-[#F2BD39] text-gray-900 rounded-lg font-bold text-lg hover:bg-yellow-500 transition-all shadow-md active:scale-[0.98]"
            >
              Update Password
            </button>
          </form>

          <ToastContainer />
        </div>
      </div>
    </>
  );
}
