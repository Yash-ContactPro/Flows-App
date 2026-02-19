import React, { useState, useMemo, useEffect, useRef } from "react";
import InsertRecordModal from "./InsertRecordModal";
import ConfirmDialog from "../common/ConfirmDialog/ConfirmDialog";
import ImportDataModal from "./ImportDataModal";
import NotificationModal from "../common/NotificationModal/NotificationModal";
import API from "../../utils/api";
import { Trash2 } from "lucide-react";

/* -------------------- CSV EXPORT -------------------- */
export const exportToCSV = (tableName, columns, records) => {
  const headers = columns.map((c) => c.name);

  const rows = records.map((row) =>
    headers.map((header) => {
      let value = row[header];
      if (value === null || value === undefined) return "";
      if (typeof value === "object") value = JSON.stringify(value);
      value = String(value).replace(/"/g, '""');
      return `"${value}"`;
    })
  );

  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join(
    "\n"
  );

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${tableName}.csv`;
  link.click();
};

/* -------------------- HELPERS -------------------- */
const stripUsrPrefix = (name = "") =>
  name
    .replace(/^usr_/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const formatColumnName = (name = "") =>
  name.replace(/_/g, " ").toUpperCase();

/* ✅ SAFE CELL RENDERER (FIX FOR ERROR #31) */
const renderCellValue = (value) => {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(renderCellValue).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

/* -------------------- COMPONENT -------------------- */
const FlowsTable = ({
  tableName,
  columns = [],
  records = [],
  onRecordInserted,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("insert");
  const [editRecord, setEditRecord] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const [insertDropdownOpen, setInsertDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportWarningOpen, setExportWarningOpen] = useState(false);

  /* -------------------- MODAL HANDLERS -------------------- */
  const openInsertModal = () => {
    setModalMode("insert");
    setEditRecord(null);
    setModalOpen(true);
  };

  const openEditModal = (record) => {
    setModalMode("edit");
    setEditRecord(record);
    setModalOpen(true);
  };

  /* -------------------- DELETE HANDLER -------------------- */
  const handleDelete = async () => {
    if (!deleteId) return;
    await API.delete(`/tables/${tableName}/records/${deleteId}`);
    setConfirmOpen(false);
    setDeleteId(null);
    onRecordInserted?.();
  };

  /* -------------------- SAFE COLUMNS -------------------- */
  const safeColumns = useMemo(
    () =>
      Array.isArray(columns)
        ? columns
            .filter((c) => c?.name)
            .map((c) => ({
              name: c.name,
              type: c.type ?? "text",
              required: Boolean(c.required),
            }))
        : [],
    [columns]
  );

  /* -------------------- FILTERED RECORDS -------------------- */
  const filteredRecords = useMemo(() => {
    if (!searchQuery.trim()) return records;
    return records.filter((r) =>
      columns.some((c) =>
        String(r[c.name] ?? "")
          .toLowerCase()
          .includes(searchQuery.toLowerCase())
      )
    );
  }, [records, columns, searchQuery]);

  /* -------------------- CLICK OUTSIDE DROPDOWN -------------------- */
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setInsertDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () =>
      document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* -------------------- EXPORT HANDLER -------------------- */
  const handleExport = () => {
    setInsertDropdownOpen(false);
    if (!records.length) {
      setExportWarningOpen(true);
      return;
    }
    exportToCSV(tableName, columns, records);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top Bar */}
      <div className="flex justify-between items-center bg-white shadow rounded-lg px-6 py-3 mb-4">
        <h2 className="font-semibold text-lg truncate">
          {stripUsrPrefix(tableName)}
        </h2>

        <div className="flex gap-2">
          {/* Search */}
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              🔍
            </span>
            <input
              type="search"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full border border-gray-300 px-10 py-2 bg-gray-100 rounded-lg text-sm focus:outline-none"
            />
          </div>

          {/* Insert Record */}
          <button
            onClick={openInsertModal}
            className="border border-gray-300 px-4 py-2 rounded-lg text-sm"
          >
            Insert Record
          </button>

          {/* Import / Export */}
          <div className="relative" ref={dropdownRef}>
            <div
              onClick={() => setInsertDropdownOpen((p) => !p)}
              className="bg-[#f2bd39] cursor-pointer px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2"
            >
              Import / Export
              <span
                className={`text-xs transition-transform ${
                  insertDropdownOpen ? "rotate-180" : ""
                }`}
              >
                ▼
              </span>
            </div>

            {insertDropdownOpen && (
              <div className="absolute right-0 mt-1 w-40 bg-white border rounded-md shadow-lg z-[100]">
                <button
                  onClick={() => {
                    setInsertDropdownOpen(false);
                    setImportModalOpen(true);
                  }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100"
                >
                  Import Data
                </button>

                <button
                  onClick={handleExport}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100"
                >
                  Export CSV
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto bg-white shadow rounded-lg">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((c) => (
                <th key={c.name} className="px-4 py-3 text-left">
                  {formatColumnName(c.name)}
                </th>
              ))}
              <th className="px-4 py-3 sticky right-0 bg-gray-50 text-center">
                ACTIONS
              </th>
            </tr>
          </thead>

          <tbody>
            {filteredRecords.map((r) => (
              <tr key={r._id} className="group">
                {columns.map((c) => (
                  <td
                   style={{padding: "14px"}}
                    key={c.name}
                    className="truncate px-4 py-3 group-hover:bg-gray-50"
                  >
                    {renderCellValue(
                      r[c.name] ??
                        r.documents?.map((d) => d[c.name]) ??
                        ""
                    )}
                  </td>
                ))}

                <td className="px-4 py-3 flex gap-2 sticky right-0 bg-white justify-center group-hover:bg-gray-50">
                  <button
                    onClick={() => openEditModal(r)}
                    className="bg-[#f2bd39] px-3 py-1 rounded-md font-semibold"
                  >
                    ✏️
                  </button>

                  <button
                    onClick={() => {
                      setDeleteId(r._id);
                      setConfirmOpen(true);
                    }}
                    className="bg-red-600 text-white px-3 py-1 rounded-md"
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      {modalOpen && (
        <InsertRecordModal
          open={modalOpen}
          tableName={tableName}
          columns={safeColumns}
          mode={modalMode}
          initialData={editRecord}
          recordId={editRecord?._id}
          onClose={() => setModalOpen(false)}
          onSuccess={onRecordInserted}
        />
      )}

      <ImportDataModal
        open={importModalOpen}
        tableName={tableName}
        columns={safeColumns}
        onClose={() => setImportModalOpen(false)}
        onSuccess={onRecordInserted}
      />

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Delete Record"
        message="Are you sure you want to delete this record?"
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => {
          setConfirmOpen(false);
          setDeleteId(null);
        }}
      />

      <NotificationModal
        isOpen={exportWarningOpen}
        title="Export Not Available"
        message="No data available to export."
        variant="info"
        onClose={() => setExportWarningOpen(false)}
      />
    </div>
  );
};

export default FlowsTable;
