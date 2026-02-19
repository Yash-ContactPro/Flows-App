import React, { useEffect, useState } from "react";
import API from "../utils/api.js"; // Axios instance
import UserCreate from "../components/usercreate/UserCreate.jsx";
import "./UserManagement.css";
import { ROLE_LABELS } from "../utils/constants/roles.js";
import { useAuth } from "../context/AuthContext.jsx";
import ConfirmDialog from "../components/common/ConfirmDialog/ConfirmDialog.jsx";
import { toast } from "react-toastify";
import {
  Edit2,
  Clock3Icon,
  Trash2,
  ShieldOff,
  CheckIcon,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const UserManagement = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [userAction, setUserAction] = useState("add");
  const [deleteUserPopupOpen, setDeleteUserPopupOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [roles, setRoles] = useState([]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(8);

  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const ERROR_MESSAGES = {
    400: "Invalid user request",
    401: "Session expired. Please login again.",
    403: "You are not authorized",
    404: "User not found",
    500: "Server error. Please try again later.",
    default: "Something went wrong",
    network: "Network error. Check your connection.",
  };

  const fetchUsers = async () => {
    try {
      const res = await API.get("/users");
      // Ensure we set an array, handling different potential response structures
      const data = Array.isArray(res.data.data) ? res.data.data : [];
      setUsers(data);
    } catch (err) {
      console.error(err);
      toast.error("Failed to fetch users");
      setUsers([]);
    }
  };

  const handleUserDeleteOptimistic = async (targetUser) => {
    const userId = targetUser?._id;
    if (!userId) {
      toast.error("User ID is required");
      return;
    }

    if (userId === user._id) {
      toast.error("You cannot delete your own account");
      return;
    }

    const previousUsers = [...users];

    // Optimistic update
    setUsers((prev) => prev.filter((u) => u._id !== userId));
    toast.info("Deleting user...");

    try {
      await API.delete(`/users/${userId}`, {
        withCredentials: true,
      });
      toast.success("User deleted successfully");
    } catch (error) {
      console.error("Delete user error:", error);
      // Rollback
      setUsers(previousUsers);
      const status = error.response?.status;
      const message = error.response?.data?.message;
      const errorMsg = status
        ? message || ERROR_MESSAGES[status] || ERROR_MESSAGES.default
        : ERROR_MESSAGES.network;
      toast.error(errorMsg);
    }
    setDeleteUserPopupOpen(false);
  };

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
    fetchUsers();
    fetchRoles();
  }, []);

  // Filter visible users (exclude super-admin logic)
  const visibleUsers = users.filter((userData) => {
    // Safety check for role object
    if (!userData.role || !userData.role.name) return false;

    return (
      userData.role.name !== "super-admin" &&
      !(user.role.name !== "super-admin" && userData.role.name === "admin")
    );
  });

  // Pagination Logic
  const totalPages = Math.ceil(visibleUsers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedUsers = visibleUsers.slice(
    startIndex,
    startIndex + itemsPerPage,
  );

  // Auto-switch page if current page becomes empty (e.g. after deletion)
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [visibleUsers.length, totalPages, currentPage]);

  const handleSaveUser = async (userData) => {
    try {
      if (editingUser && userAction === "edit") {
        const response = await API.put(
          `/users/${editingUser._id}/update`,
          userData,
          {
            withCredentials: true,
          },
        );
        toast.success("User updated successfully");
        if (response.data.generatedPassword)
          console.log(response.data.generatedPassword);
      } else {
        const response = await API.post("/users", userData, {
          withCredentials: true,
        });

        toast.success("New user added successfully");

      }

      await fetchUsers();
      setUserAction("add");
      setShowModal(false);
      setEditingUser(null);
    } catch (err) {
      console.error("SAVE USER ERROR:", err.response?.data || err);
      const errorMessage = err.response?.data?.message || "Failed to save user";
      toast.error(errorMessage);
    }
  };

  const handleToggleStatus = async (userId, fullName) => {
    if (
      !window.confirm(`Are you sure you want to change status for ${fullName}?`)
    )
      return;

    try {
      await API.put(`/users/${userId}/toggle-status`, {
        withCredentials: true,
      });
      fetchUsers();
      toast.success("User status updated successfully");
    } catch (err) {
      const errorMessage =
        err.response?.data?.message || "Failed to update user status";
      toast.error(errorMessage);
    }
  };

  return (
    <div className="page">
      <div className="header">
        <div>
          <h1>User Management</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage team members with ease and full control.
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={() => {
            setEditingUser(null);
            setShowModal(true);
            setUserAction("add");
          }}
        >
          + Add User
        </button>
      </div>

      <div className="card">
        {/* Table Container with fixed height/overflow if needed */}
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedUsers.length > 0 ? (
                paginatedUsers.map((userData, index) => {
                  const fullName = (
                    userData.fullName ||
                    userData.firstName ||
                    ""
                  )
                    .trim()
                    .replace(/^\w/, (c) => c.toUpperCase());
                  const initials = userData.firstName
                    ? `${userData.firstName[0]}${
                        userData.lastName?.[0] || ""
                      }`.toUpperCase()
                    : "U";

                  return (
                    <tr key={userData._id || index}>
                      <td>
                        <div className="user">
                          <div className="avatar">{initials}</div>
                          <div>
                            <strong>{fullName}</strong>
                            <div className="email">
                              {userData.email || "No email"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {ROLE_LABELS[userData.role.name] || userData.role.name}
                      </td>
                      <td>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold
                          ${
                            userData.status === 1
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-500"
                          }
                        `}
                        >
                          {userData.status === 1 ? (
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

                      <td className="actions">
                        <button
                          onClick={() => {
                            setEditingUser(userData);
                            setShowModal(true);
                            setUserAction("edit");
                          }}
                          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-sm font-medium text-gray-700 border border-gray-300 rounded-md hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-300 transition cursor-pointer"
                        >
                          <Edit2 className="h-4 w-4" />
                          Edit
                        </button>

                        <button
                          onClick={() => {
                            setUserToDelete(userData);
                            setDeleteUserPopupOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-sm font-medium text-gray-700 border-gray-300 border rounded-md hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-red-300 transition cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </button>

                        <button
                          className={`inline-flex items-center justify-center gap-2 px-2 py-1.5 text-sm font-semibold rounded-md
                            focus:outline-none focus:ring-2 transition cursor-pointer border min-w-[7.5rem] ${
                              userData.status === 1
                                ? "text-red-500 border-red-300 hover:bg-red-200 focus:ring-red-300"
                                : "text-green-500 border-green-300 hover:bg-green-200 focus:ring-green-300"
                            }`}
                          onClick={() =>
                            handleToggleStatus(userData._id, fullName)
                          }
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full ${
                              userData.status === 1
                                ? "bg-red-500"
                                : "bg-green-500"
                            }`}
                          >
                            {userData.status === 1 ? (
                              <ShieldOff className="h-4 w-4 text-white" />
                            ) : (
                              <CheckIcon className="h-4 w-4 text-white" />
                            )}
                          </span>

                          <span>
                            {userData.status === 1 ? "Deactivate" : "Activate"}
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="4" className="text-center py-8 text-gray-500">
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {visibleUsers.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 sm:px-6 mt-4">
            <div className="flex flex-1 justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() =>
                  setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                }
                disabled={currentPage === totalPages}
                className="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>

            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing <span className="font-medium">{startIndex + 1}</span>{" "}
                  to{" "}
                  <span className="font-medium">
                    {Math.min(startIndex + itemsPerPage, visibleUsers.length)}
                  </span>{" "}
                  of <span className="font-medium">{visibleUsers.length}</span>{" "}
                  users
                </p>
              </div>

              <div>
                <nav
                  className="isolate inline-flex -space-x-px rounded-md shadow-sm"
                  aria-label="Pagination"
                >
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                  >
                    <span className="sr-only">First</span>
                    <ChevronsLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(prev - 1, 1))
                    }
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                  >
                    <span className="sr-only">Previous</span>
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>

                  {/* Page Indicator */}
                  <span className="relative inline-flex items-center px-4 py-2 text-sm font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 focus:outline-offset-0">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                    }
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                  >
                    <span className="sr-only">Next</span>
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                  >
                    <span className="sr-only">Last</span>
                    <ChevronsRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}

        <ConfirmDialog
          isOpen={deleteUserPopupOpen}
          title="Confirm Delete User"
          confirmText="Delete"
          message={`Are you sure you want to delete user '${
            userToDelete
              ? userToDelete.fullName || userToDelete.firstName
              : "Unknown"
          }'? <br/> <strong>This action cannot be undone.</strong>`}
          variant="danger"
          onConfirm={() => {
            handleUserDeleteOptimistic(userToDelete);
          }}
          onCancel={() => {
            setDeleteUserPopupOpen(false);
            setUserToDelete(null);
          }}
        />
      </div>

      {showModal && (
        <UserCreate
          user={editingUser}
          currentUser={user}
          roles = {roles}
          onSave={handleSaveUser}
          userAction={userAction}
          onCancel={() => {
            setShowModal(false);
            setEditingUser(null);
          }}
        />
      )}
    </div>
  );
};

export default UserManagement;
