import React, { useEffect, useState } from "react";
import API from "../../utils/api";
import { toast } from "react-toastify";
import { Edit2, Trash2, ShieldCheck } from "lucide-react";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";
import SinchProjectModal from "../../components/Sinch/SinchProjectModal";

const SinchDashboard = () => {
  const [projects, setProjects] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);

  /* ---------------- ConvAPI STATE ---------------- */
  const [convApiForm, setConvApiForm] = useState({
    CONVAPI_ENDPOINT_URL: "",
    TEMPLATE_STORE_URL: "",
  });

  const [loadingConvApi, setLoadingConvApi] = useState(false);

  /* -------------------- HELPERS -------------------- */
  const maskValue = () => "*".repeat(8);

  /* ---------------- FETCH PROJECTS ---------------- */
  const fetchProjects = async () => {
    try {
      const res = await API.get("/sinch/projects");
      setProjects(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      toast.error("Failed to fetch Sinch projects");
      setProjects([]);
    }
  };

  /* ---------------- FETCH ConvAPI SETTINGS ---------------- */
  const fetchConvApiSettings = async () => {
    try {
      const { data } = await API.get("/sinch/settings/convapi");
      if (data?.success && data?.data) {
        setConvApiForm({
          CONVAPI_ENDPOINT_URL: data.data.CONVAPI_ENDPOINT_URL || "",
          TEMPLATE_STORE_URL: data.data.TEMPLATE_STORE_URL || "",
        });
      }
    } catch {
      toast.error("Failed to fetch ConvAPI settings");
    }
  };

  useEffect(() => {
    fetchProjects();
    fetchConvApiSettings();
  }, []);

  /* ---------------- ConvAPI HANDLERS ---------------- */
  const handleConvApiChange = (e) => {
    const { name, value } = e.target;
    setConvApiForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleConvApiReset = () => {
    setConvApiForm({
      CONVAPI_ENDPOINT_URL: "",
      TEMPLATE_STORE_URL: "",
    });
  };

  const handleConvApiSave = async () => {
    setLoadingConvApi(true);

    if (
      !convApiForm.CONVAPI_ENDPOINT_URL ||
      !convApiForm.TEMPLATE_STORE_URL
    ) {
      toast.error("Please fill in all required fields.");
      setLoadingConvApi(false);
      return;
    }

    try {
      await API.post("/sinch/settings/convapi", convApiForm);
      toast.success("ConvAPI settings saved successfully!");
    } catch {
      toast.error("Failed to save ConvAPI settings.");
    } finally {
      setLoadingConvApi(false);
    }
  };

  /* ---------------- ADD / EDIT PROJECT ---------------- */
  const handleSaveProject = async (payload) => {
    try {
      if (editingProject) {
        await API.put(`/sinch/projects/${editingProject._id}`, payload);
        toast.success("Project updated successfully");
      } else {
        await API.post("/sinch/projects", payload);
        toast.success("Project added successfully");
      }
      setShowModal(false);
      setEditingProject(null);
      fetchProjects();
    } catch {
      toast.error("Failed to save project");
    }
  };

  /* ---------------- DELETE ---------------- */
  const handleDelete = async () => {
    try {
      await API.delete(`/sinch/projects/${projectToDelete._id}`);
      toast.success("Project deleted successfully");
      fetchProjects();
    } catch {
      toast.error("Failed to delete project");
    } finally {
      setDeleteDialogOpen(false);
      setProjectToDelete(null);
    }
  };

  /* ---------------- SET DEFAULT ---------------- */
  const handleSetDefault = async (project) => {
    try {
      await Promise.all(
        projects.map((p) =>
          API.put(`/sinch/projects/${p._id}`, {
            ...p,
            isDefault: p._id === project._id,
          })
        )
      );
      toast.success(
        `"${project.configProfileName}" is now the default project`
      );
      fetchProjects();
    } catch {
      toast.error("Failed to set default project");
    }
  };

  return (
    <div className="page">
      {/* HEADER */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1">Sinch Dashboard</h2>
        <p className="text-sm text-gray-500">
          Manage Sinch projects and credentials.
        </p>
      </div>

      {/* ---------------- ConvAPI Details ---------------- */}
      <div className="card mb-6">
        <h3 className="text-lg font-semibold mb-6 pb-3">
          ConvAPI Details
        </h3>

        <div className="mb-5">
          <label className="block font-semibold text-sm mb-1">
            ConvAPI Endpoint URL <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            name="CONVAPI_ENDPOINT_URL"
            value={convApiForm.CONVAPI_ENDPOINT_URL}
            onChange={handleConvApiChange}
            className="w-1/2 px-3 py-2 text-sm border border-gray-300 rounded-md"
          />
        </div>

        <div className="mb-5">
          <label className="block font-semibold text-sm mb-1">
            Message Template Store URL <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            name="TEMPLATE_STORE_URL"
            value={convApiForm.TEMPLATE_STORE_URL}
            onChange={handleConvApiChange}
            className="w-1/2 px-3 py-2 text-sm border border-gray-300 rounded-md"
          />
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleConvApiSave}
            disabled={loadingConvApi}
            className="btn-primary"
          >
            {loadingConvApi ? "Saving..." : "Save"}
          </button>

         
        </div>
      </div>

      {/* ---------------- Configuration Profile (AS IS) ---------------- */}
      <div className="card">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">
            Configuration Profiles
          </h2>

          <button
            className="btn-primary"
            onClick={() => {
              setEditingProject(null);
              setShowModal(true);
            }}
          >
            + Add Profile
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="sinch-table">
            <thead>
              <tr>
                <th>Configuration Profile Name</th>
                <th>Sinch Project ID</th>
                <th>Region</th>
                <th>Key ID</th>
                <th>Key Secret</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {projects.length > 0 ? (
                projects.map((project) => (
                  <tr key={project._id}>
                    <td>{project.configProfileName}</td>
                    <td>{project.sinchProjectId}</td>
                    <td>{project.region}</td>
                    <td>{project.keyId}</td>
                    <td className="font-mono text-sm">
                      {maskValue(project.keySecret)}
                    </td>

                    <td className="flex gap-2">
                      <button
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium
                          text-gray-700 border border-gray-300 rounded-md hover:bg-gray-100"
                        onClick={() => {
                          setEditingProject(project);
                          setShowModal(true);
                        }}
                      >
                        <Edit2 className="h-4 w-4" /> Edit
                      </button>

                      <button
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium
                          border border-gray-300 rounded-md hover:bg-red-200"
                        onClick={() => {
                          setProjectToDelete(project);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>

                      <button
                        className={`px-3 py-1.5 rounded-md text-sm font-medium border
                          ${
                            project.isDefault
                              ? "bg-[#f2bd39] border-[#f2bd39] text-black"
                              : "bg-yellow-50 border-yellow-200 text-gray-700"
                          }
                          hover:bg-[#f2bd39] hover:text-black transition-colors`}
                        onClick={() => handleSetDefault(project)}
                      >
                        <span className="inline-flex items-center gap-1">
                          <ShieldCheck className="h-4 w-4" />
                          {project.isDefault ? "Default" : "Set Default"}
                        </span>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-gray-500">
                    No Sinch projects found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DELETE CONFIRMATION */}
      <ConfirmDialog
        isOpen={deleteDialogOpen}
        title="Delete Project"
        confirmText="Delete"
        variant="danger"
        message={`Are you sure you want to delete project "${projectToDelete?.configProfileName}"?`}
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setProjectToDelete(null);
        }}
      />

      {/* ADD / EDIT MODAL */}
      {showModal && (
        <SinchProjectModal
          project={editingProject}
          onCancel={() => {
            setShowModal(false);
            setEditingProject(null);
          }}
          onSave={handleSaveProject}
        />
      )}
    </div>
  );
};

export default SinchDashboard;
