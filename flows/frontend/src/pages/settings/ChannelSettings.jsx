import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../utils/api.js";
import { Edit2, Trash2, CheckIcon, ShieldOff, Clock3Icon } from "lucide-react";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog.jsx";

const ChannelSettings = () => {
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(false);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingChannel, setEditingChannel] = useState(null);
  const [channelName, setChannelName] = useState("");

  // Confirm dialog state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [channelToDelete, setChannelToDelete] = useState(null);

  // ----------------------
  // FETCH CHANNELS
  // ----------------------
  const fetchChannels = async () => {
    try {
      const res = await API.get("/channels", { withCredentials: true });
      setChannels(res.data?.data || []);
    } catch (err) {
      toast.error("Failed to load channels");
    }
  };

  useEffect(() => {
    fetchChannels();
  }, []);

  // ----------------------
  // SAVE (ADD / EDIT)
  // ----------------------
  const handleSaveChannel = async () => {
    if (!channelName.trim()) {
      toast.error("Channel name is required");
      return;
    }

    try {
      if (editingChannel) {
        await API.put(
          `/channels/${editingChannel._id}`,
          { name: channelName },
          { withCredentials: true }
        );
        toast.success("Channel updated successfully");
      } else {
        await API.post(
          "/channels",
          { name: channelName },
          { withCredentials: true }
        );
        toast.success("Channel added successfully");
      }

      setShowModal(false);
      setEditingChannel(null);
      setChannelName("");
      fetchChannels();
    } catch (err) {
      toast.error("Failed to save channel");
    }
  };

  // ----------------------
  // DELETE
  // ----------------------
  const handleConfirmDelete = async () => {
    if (!channelToDelete) return;

    try {
      await API.delete(`/channels/${channelToDelete._id}`, {
        withCredentials: true,
      });
      toast.success("Channel deleted");
      fetchChannels();
    } catch (err) {
      toast.error("Failed to delete channel");
    } finally {
      setConfirmOpen(false);
      setChannelToDelete(null);
    }
  };

  const handleCancelDelete = () => {
    setConfirmOpen(false);
    setChannelToDelete(null);
  };

  // ----------------------
  // TOGGLE STATUS
  // ----------------------
  const toggleStatus = async (channel) => {
    try {
      await API.put(
        `/channels/${channel._id}/toggle-status`,
        {},
        { withCredentials: true }
      );
      toast.success("Channel status updated");
      fetchChannels();
    } catch (err) {
      toast.error("Failed to update status");
    }
  };

  return (
    <div className="page">
      {/* Header */}
      <div className="header flex justify-between items-center mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Channel Settings</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage communication channels and their status.
          </p>
        </div>

        <button
          className="btn-primary px-4 py-2"
          onClick={() => {
            setEditingChannel(null);
            setChannelName("");
            setShowModal(true);
          }}
        >
          + Add Channel
        </button>
      </div>

      {/* Card */}
      <div className="card p-4">
        <div className="overflow-x-auto">
          <table className="w-full table-auto border-collapse">
            <thead>
              <tr className="text-left ">
                <th className="py-2">Channel</th>
                <th className="py-2">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>

            <tbody>
              {channels.length > 0 ? (
                channels.map((channel) => (
                  <tr key={channel._id} className="">
                    <td className="font-semibold py-2">{channel.name}</td>

                    {/* Status */}
                    <td className="py-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold ${
                          channel.status === 1
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {channel.status === 1 ? (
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

                    {/* Actions */}
                    <td className="py-2 flex gap-2 flex-wrap">
                      <button
                        onClick={() => {
                          setEditingChannel(channel);
                          setChannelName(channel.name);
                          setShowModal(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-100 transition"
                      >
                        <Edit2 className="h-4 w-4" />
                        Edit
                      </button>

                      <button
                        onClick={() => {
                          setChannelToDelete(channel);
                          setConfirmOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-sm border  border-gray-300 rounded-md hover:bg-red-200 transition"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>

                      <button
                        onClick={() => toggleStatus(channel)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 text-sm font-semibold rounded-md border  border-gray-300 transition ${
                          channel.status === 1
                            ? "text-red-500 border-gray-300 hover:bg-red-200"
                            : "text-green-500 border-green-300 hover:bg-green-200"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full ${
                            channel.status === 1 ? "bg-red-500" : "bg-green-500"
                          }`}
                        >
                          {channel.status === 1 ? (
                            <ShieldOff className="h-4 w-4 text-white" />
                          ) : (
                            <CheckIcon className="h-4 w-4 text-white" />
                          )}
                        </span>
                        {channel.status === 1 ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="3" className="text-center py-8 text-gray-500">
                    No channels found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-md p-6">
            <h2 className="text-lg font-semibold mb-4">
              {editingChannel ? "Edit Channel" : "Add Channel"}
            </h2>

            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1">
                Channel Name
              </label>

              <input
                type="text"
                placeholder="e.g. Facebook, WhatsApp, Instagram"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                className="w-full px-2 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-300 placeholder-gray-400 transition"
              />

              <p className="text-xs text-gray-500 mt-1">
                This name will be used to identify the channel in the system.
              </p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 bg-gray-200 rounded-md hover:bg-gray-300 transition"
              >
                Cancel
              </button>
              <button onClick={handleSaveChannel} className="btn-primary px-4 py-2">
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        title="Delete Channel"
        message={`Are you sure you want to delete "${channelToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />
    </div>
  );
};

export default ChannelSettings;
