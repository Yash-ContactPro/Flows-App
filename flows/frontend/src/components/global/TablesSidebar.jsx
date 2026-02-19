import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import CreateTableModal from "../global/CreateTableModal";
import NotificationModal from "../common/NotificationModal/NotificationModal";
import ImportDataModal from "../global/ImportDataModal";
import ConfirmDialog from "../common/ConfirmDialog/ConfirmDialog";
import API from "../../utils/api";
import RenameTableModal from "../common/RenameDialog/RenameTableModal";

// Helper to format table names
const stripUsrPrefix = (name = "") => {
  const cleaned = name.startsWith("usr_") ? name.replace(/^usr_/, "") : name;
  return cleaned.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};

const TablesSidebar = ({
  onTableSelect,
  selectedTable,
  onExportData,
  tableColumns = [],
}) => {
  const [openCreateModal, setOpenCreateModal] = useState(false);
  const [tableName, setTableName] = useState("");
  const [tableDesc, setTableDesc] = useState("");
  const [columns, setColumns] = useState([{ name: "text", type: "text" }]);
  const [tables, setTables] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuOpenIndex, setMenuOpenIndex] = useState(null);
  const [currentTable, setCurrentTable] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const [notification, setNotification] = useState({
    isOpen: false,
    title: "",
    message: "",
    variant: "info",
  });

  const [deleteDialog, setDeleteDialog] = useState({
    isOpen: false,
    tableFullName: null,
    tableDisplayName: "",
  });

    const [renameModal, setRenameModal] = useState({
    isOpen: false,
    tableFullName: null,
    currentName: "",
  });

  const menuRefs = useRef([]);

  /* -------------------- FETCH TABLES -------------------- */
  const fetchTables = useCallback(async () => {
    try {
      const res = await API.get("/tables");
      const rawTables = res.data?.data || [];
      const normalized = rawTables.map((name) => ({
        fullName: name,
        displayName: stripUsrPrefix(name),
      }));
      setTables(normalized);
    } catch (err) {
      console.error(err);
      setTables([]);
      showNotification("Error", "Failed to fetch tables", "danger");
    }
  }, []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  /* -------------------- OUTSIDE CLICK -------------------- */
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        menuOpenIndex !== null &&
        menuRefs.current[menuOpenIndex] &&
        !menuRefs.current[menuOpenIndex].contains(event.target)
      ) {
        setMenuOpenIndex(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpenIndex]);

  /* -------------------- COLUMN HELPERS -------------------- */
  const addColumn = () =>
    setColumns((cols) => [...cols, { name: "", type: "" }]);
  const removeColumn = (index) =>
    setColumns((cols) => cols.filter((_, i) => i !== index));
  const updateColumn = (index, field, value) => {
    setColumns((cols) => {
      const updated = [...cols];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  /* -------------------- NOTIFICATIONS -------------------- */
  const showNotification = (title, message, variant = "info") => {
    setNotification({ isOpen: true, title, message, variant });
  };

  /* -------------------- CREATE TABLE -------------------- */
  const createTable = async () => {
    if (!tableName.trim()) {
      showNotification("Error", "Table name cannot be empty", "danger");
      return;
    }
    try {
      const res = await API.post("/tables", { tableName, columns });
      if (!res.data.success) {
        showNotification(
          "Error",
          res.data.error || "Failed to create table",
          "danger"
        );
        return;
      }
      setTableName("");
      setTableDesc("");
      setColumns([{ name: "text", type: "text" }]);
      setOpenCreateModal(false);
      fetchTables();
      showNotification("Success", "Table created successfully", "success");
    } catch (err) {
      showNotification(
        "Error",
        err.response?.data?.error || err.message,
        "danger"
      );
    }
  };

  /* -------------------- DELETE TABLE -------------------- */
  const confirmDeleteTable = (tableFullName, tableDisplayName) => {
    setDeleteDialog({
      isOpen: true,
      tableFullName,
      tableDisplayName,
    });
  };

  const deleteTable = async () => {
    const { tableFullName, tableDisplayName } = deleteDialog;
    try {
      const res = await API.delete(`/tables/${tableFullName}`);
      if (!res.data.success) {
        showNotification("Error", res.data.error || "Delete failed", "danger");
        return;
      }
      setMenuOpenIndex(null);
      fetchTables();
      if (selectedTable?.fullName === tableFullName) onTableSelect(null);
      showNotification(
        "Success",
        res.data.message || `Table ${tableDisplayName} deleted`,
        "success"
      );
    } catch (err) {
      showNotification(
        "Error",
        err.response?.data?.error || "Failed to delete table",
        "danger"
      );
    } finally {
      setDeleteDialog({
        isOpen: false,
        tableFullName: null,
        tableDisplayName: "",
      });
    }
  };

  /* -------------------- RENAME TABLE -------------------- */
  const openRenameModal = (tableFullName, currentName) => {
    setRenameModal({
      isOpen: true,
      tableFullName,
      currentName,
    });
    setMenuOpenIndex(null);
  };

  const handleRename = async (newName) => {
    try {
      const res = await API.put(`/tables/${renameModal.tableFullName}`, {
        newName,
      });
      if (!res.data.success) {
        showNotification(
          "Error",
          res.data.error || "Failed to rename table",
          "danger"
        );
        return;
      }
      fetchTables();
      if (selectedTable?.fullName === renameModal.tableFullName) {
        onTableSelect({
          fullName: `usr_${newName}`,
          displayName: newName,
        });
      }
      showNotification(
        "Success",
        res.data.message || "Table renamed",
        "success"
      );
    } catch (err) {
      showNotification(
        "Error",
        err.response?.data?.error || "Failed to rename table",
        "danger"
      );
    } finally {
      setRenameModal({ isOpen: false, tableFullName: null, currentName: "" });
    }
  };

  /* -------------------- HANDLE TABLE CLICK -------------------- */
  const handleTableClick = async (table) => {
    try {
      const res = await API.get(`/tables/${table.fullName}/records`);
      const data = res.data || {};
      const records = Array.isArray(data.records) ? data.records : [];
      const rawColumns = Array.isArray(data.columns) ? data.columns : [];

      const safeColumnsFromAPI = rawColumns.map((c) => ({
        name: c.name,
        type: ["numeric", "boolean", "timestamp"].includes(c.type)
          ? c.type
          : "text",
        required: Boolean(c.required),
      }));

      const fullTableInfo = {
        fullName: table.fullName,
        displayName: table.displayName,
        schema: { columns: safeColumnsFromAPI },
        records,
      };

      onTableSelect(fullTableInfo);
      setMenuOpenIndex(null);
    } catch (err) {
      console.error(err);
      showNotification("Error", "Failed to fetch table details", "danger");
    }
  };

  /* -------------------- FILTERED TABLES -------------------- */
  const filteredTables = tables.filter((table) =>
    table.displayName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  /* -------------------- SAFE COLUMNS -------------------- */
  const safeColumns = useMemo(
    () =>
      Array.isArray(tableColumns)
        ? tableColumns
            .filter((c) => c?.name)
            .map((c) => ({
              name: c.name,
              type: c.type ?? "text",
              required: Boolean(c.required),
            }))
        : [],
    [tableColumns]
  );

  /* -------------------- OPEN IMPORT MODAL -------------------- */
  const openImportModal = async (table) => {
    try {
      const res = await API.get(`/tables/${table.fullName}/records`);
      const data = res.data || {};
      const rawColumns = Array.isArray(data.columns) ? data.columns : [];

      const safeColumnsFromAPI = rawColumns.map((c) => ({
        name: c.name,
        type: ["numeric", "boolean", "timestamp"].includes(c.type)
          ? c.type
          : "text",
        required: Boolean(c.required),
      }));

      setColumns(safeColumnsFromAPI);
      setCurrentTable(table);
      setImportModalOpen(true);
    } catch (err) {
      console.error(err);
      showNotification("Error", "Failed to fetch table columns", "danger");
    }
  };

  /* -------------------- RENDER -------------------- */
  return (
    <>
      {/* SIDEBAR */}
      <aside className="w-72 h-screen flex flex-col">
        {/* HEADER */}
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm text-gray-700">Tables</h2>
            <button
              onClick={() => setOpenCreateModal(true)}
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#f2bd39] text-sm font-semibold"
            >
              +
            </button>
          </div>
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              🔍
            </span>
            <input
              type="search"
              placeholder="Search Tables"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full border border-gray-300 px-10 py-2 bg-gray-100 rounded-lg text-sm focus:outline-none"
            />
          </div>
        </div>

        {/* TABLE LIST */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filteredTables.length === 0 ? (
            <p className="text-gray-400 text-sm">No tables found</p>
          ) : (
            filteredTables.map((table, index) => (
              <div
                key={table.fullName}
                className={`flex items-center justify-between px-2 rounded text-sm cursor-pointer ${
                  selectedTable?.fullName === table.fullName
                    ? "rounded-lg border bg-[#f2bd39] text-black border-[#f5af00]"
                    : ""
                }`}
                onClick={() => handleTableClick(table)}
              >
                <div title={table.displayName}>{table.displayName}</div>
                <div
                  className="relative"
                  onClick={(e) => e.stopPropagation()}
                  ref={(el) => (menuRefs.current[index] = el)}
                >
                  <button
                    style={{ padding: "8px" }}
                    onClick={() =>
                      setMenuOpenIndex(menuOpenIndex === index ? null : index)
                    }
                  >
                    ⋮
                  </button>
                  {menuOpenIndex === index && (
                    <div className="absolute right-0 mt-1 w-36 bg-white border border-gray-300 rounded-lg shadow-lg z-10">
                      <button
                        onClick={() =>
                          openRenameModal(table.fullName, table.displayName)
                        }
                        className="w-full text-left px-3 py-2 border-b border-gray-300 text-sm hover:bg-gray-100"
                      >
                        Rename
                      </button>
                      <button
                        onClick={() =>
                          confirmDeleteTable(table.fullName, table.displayName)
                        }
                        className="w-full text-left px-3 py-2 border-b border-gray-300 text-sm hover:bg-gray-100"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => openImportModal(table)}
                        className="w-full text-left px-3 py-2 border-b border-gray-300 text-sm hover:bg-gray-100"
                      >
                        Import Records
                      </button>
                      <button
                        onClick={() => {
                          if (selectedTable?.fullName !== table.fullName) {
                            showNotification(
                              "Error",
                              "Select table first to export CSV",
                              "danger"
                            );
                            return;
                          }

                          if (
                            !selectedTable?.records ||
                            selectedTable.records.length === 0
                          ) {
                            showNotification(
                              "Error",
                              "No data available for exporting",
                              "danger"
                            );
                            return;
                          }

                          onExportData?.();
                          showNotification(
                            "Success",
                            `CSV exported for ${table.displayName}`,
                            "success"
                          );
                        }}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100"
                      >
                        Export CSV
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* CREATE TABLE MODAL */}
      <CreateTableModal
        open={openCreateModal}
        tableName={tableName}
        tableDesc={tableDesc}
        columns={columns}
        setTableName={setTableName}
        setTableDesc={setTableDesc}
        addColumn={addColumn}
        removeColumn={removeColumn}
        updateColumn={updateColumn}
        onClose={() => setOpenCreateModal(false)}
        onCreate={createTable}
      />

      {/* IMPORT DATA MODAL */}
      {currentTable && (
        <ImportDataModal
          open={importModalOpen}
          tableName={currentTable.fullName}
          columns={columns}
          onClose={() => setImportModalOpen(false)}
          onSuccess={() => {
            handleTableClick(currentTable);
            setImportModalOpen(false);
            showNotification(
              "Success",
              `CSV imported for ${currentTable.displayName}`,
              "success"
            );
          }}
        />
      )}

      {/* NOTIFICATION MODAL */}
      <NotificationModal
        isOpen={notification.isOpen}
        title={notification.title}
        message={notification.message}
        variant={notification.variant}
        onClose={() => setNotification({ ...notification, isOpen: false })}
      />

      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Delete Table"
        message={`Are you sure you want to delete "${deleteDialog.tableDisplayName}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={deleteTable}
        onCancel={() =>
          setDeleteDialog({
            isOpen: false,
            tableFullName: null,
            tableDisplayName: "",
          })
        }
      />

      {/* RENAME TABLE MODAL */}
      <RenameTableModal
        open={renameModal.isOpen}
        currentName={renameModal.currentName}
        onClose={() =>
          setRenameModal({
            isOpen: false,
            tableFullName: null,
            currentName: "",
          })
        }
        onRename={handleRename}
      />
    </>
  );
};

export default TablesSidebar;
