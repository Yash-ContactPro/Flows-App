import React, { useEffect, useState } from "react";
import API from "../utils/api.js";
import { toast } from "react-toastify";
import { CheckIcon, ShieldOff, Clock3Icon, Loader2 } from "lucide-react"; // Added Loader2
import ConfirmDialog from "../components/common/ConfirmDialog/ConfirmDialog.jsx";
import { ROLE_LABELS } from "../utils/constants/roles.js";

const RoleManagement = () => {
  const [roles, setRoles] = useState([]);
  const [confirmDeactivateOpen, setConfirmDeactivateOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState(null);

  // Track which role ID is currently being updated
  const [updatingRoleId, setUpdatingRoleId] = useState(null);

  const fetchRoles = async () => {
    try {
      const res = await API.get("/roles", { withCredentials: true });
      setRoles(Array.isArray(res.data.data) ? res.data.data : []);
    } catch (error) {
      console.error("Fetch roles error:", error);
      toast.error("Failed to fetch roles");
      setRoles([]);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  const handleToggleRoleStatus = async (role, forceDeactivate) => {
    // Start Loading
    setUpdatingRoleId(role._id);

    try {
      const res = await API.put(
        `/roles/${role._id}/status`,
        { forceDeactivate },
        { withCredentials: true },
      );

      toast.success(res.data.message);
      await fetchRoles();
      setConfirmDeactivateOpen(false);
      setSelectedRole(null);
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data;

      if (status === 409 && data?.userExist) {
        setSelectedRole(role);
        setConfirmDeactivateOpen(true);
        // We don't clear loading here yet because the "flow" is still active
        // until they confirm or cancel in the dialog.
        return;
      }

      toast.error(data?.message || "Failed to update role status");
    } finally {
      // End Loading (unless dialog is open, we reset it here for safety)
      setUpdatingRoleId(null);
    }
  };

  return (
    <div className="page">
      <div className="header">
        <div>
          <h1>Role Management</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage roles and control system access securely.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th className="w-40">Role Name</th>
                <th className="w-auto max-w-md">Description</th>
                <th className="w-40">Status</th>
                <th className="w-44">Action</th>
              </tr>
            </thead>
            <tbody>
              {roles.length > 0 ? (
                roles.map((role) => {
                  const isLoading = updatingRoleId === role._id;

                  return (
                    <tr key={role._id}>
                      <td>
                        <strong>{ROLE_LABELS[role.name]}</strong>
                      </td>
                      <td>{role.description || "No description"}</td>
                      <td>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold
                          ${
                            role.isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-500"
                          }
                        `}
                        >
                          {role.isActive ? (
                            <>
                              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500">
                                <CheckIcon className="h-3 w-3 text-white" />
                              </div>
                              Active
                            </>
                          ) : (
                            <>
                              <Clock3Icon className="h-4 w-4" />
                              Inactive
                            </>
                          )}
                        </span>
                      </td>
                      <td>
                        <button
                          disabled={role.name === "super-admin" || isLoading}
                          className={`inline-flex items-center justify-center gap-2 px-2 py-1.5 text-sm font-semibold rounded-md
                                                    focus:outline-none focus:ring-2 transition cursor-pointer border min-w-[7.5rem]
                            ${
                              role.isActive
                                ? "text-red-500 border-gray-300 hover:bg-red-200 focus:ring-gray-300"
                                : "text-green-500 border-green-300 hover:bg-green-200 focus:ring-green-300"
                            }
                            ${
                              role.name === "super-admin" || isLoading
                                ? "opacity-50 cursor-not-allowed"
                                : "cursor-pointer"
                            }`}
                          onClick={() => handleToggleRoleStatus(role)}
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full ${
                              isLoading
                                ? "bg-transparent"
                                : role.isActive
                                  ? "bg-red-500"
                                  : "bg-green-500"
                            }`}
                          >
                            {isLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin text-current" />
                            ) : role.isActive ? (
                              <ShieldOff className="h-4 w-4 text-white" />
                            ) : (
                              <CheckIcon className="h-4 w-4 text-white" />
                            )}
                          </span>

                          {isLoading
                            ? "Updating..."
                            : role.isActive
                              ? "Deactivate"
                              : "Activate"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="3" className="text-center py-8 text-gray-500">
                    No roles found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmDeactivateOpen}
        title="Confirm Role Deactivation"
        message="Users exist for this role. Are you sure you want to deactivate the user role? <br/><strong>This action cannot be undone.</strong>"
        confirmText="Yes, Deactivate"
        cancelText="Cancel"
        variant="danger"
        onConfirm={() => handleToggleRoleStatus(selectedRole, true)}
        onCancel={() => {
          setConfirmDeactivateOpen(false);
          setSelectedRole(null);
          setUpdatingRoleId(null); // Clear loading on cancel
        }}
      />
    </div>
  );
};

export default RoleManagement;
