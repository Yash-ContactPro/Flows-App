import React, { useMemo, useState, useEffect, useCallback } from "react";
import { Trash2 } from "lucide-react";

export const DATA_TYPES = [
  { value: "text", label: "Text" },
  { value: "numeric", label: "Number" },
  { value: "boolean", label: "Boolean" },
  { value: "timestamp", label: "Timestamp" },
  { value: "json", label: "JSON" },
  { value: "email", label: "Email" },
  { value: "url", label: "URL" },
  { value: "phone", label: "Phone Number" },
];

/* ---------- helpers ---------- */
const normalizeName = (value = "") =>
  value.trim().replace(/\s+/g, "_").toLowerCase();

const isValidColumn = (col) =>
  Boolean(col?.name?.trim() && col?.type);

/* ---------- Main Modal ---------- */
const CreateTableModal = ({
  open,
  tableName,
  tableDesc,
  columns = [],
  setTableName,
  setTableDesc,
  addColumn,
  removeColumn,
  updateColumn,
  onClose,
  onCreate,
}) => {
  if (!open) return null;

  /* ---------- Touched State ---------- */
  const [touched, setTouched] = useState({
    tableName: false,
    columns: [],
  });

  useEffect(() => {
    setTouched((prev) => ({
      tableName: prev.tableName,
      columns: columns.map((_, i) => prev.columns[i] || false),
    }));
  }, [columns]);

  /* ---------- VALIDATION ---------- */
  const tableNameError = useMemo(() => {
    if (!touched.tableName) return null;
    if (!tableName?.trim()) return "Table name is required";
    return null;
  }, [tableName, touched.tableName]);

  const columnErrors = useMemo(() => {
    return columns.map((col, i) => {
      if (!touched.columns[i]) return null;
      if (!col.name?.trim()) return "Column name required";
      if (!col.type) return "Column type required";
      return null;
    });
  }, [columns, touched.columns]);

  const hasRequiredColumn = useMemo(
    () => columns.some((c) => c?.required === true),
    [columns]
  );

  const isFormValid = useMemo(() => {
    return (
      !tableNameError &&
      columns.length > 0 &&
      columns.every(isValidColumn) &&
      hasRequiredColumn
    );
  }, [tableNameError, columns, hasRequiredColumn]);

  /* ---------- HANDLERS ---------- */
  const markColumnTouched = useCallback((index) => {
    setTouched((p) => {
      const c = [...p.columns];
      c[index] = true;
      return { ...p, columns: c };
    });
  }, []);

  const handleCreate = useCallback(() => {
    if (!isFormValid) return;

    const payload = {
      tableName: normalizeName(tableName),
      tableDesc: tableDesc?.trim() || "",
      columns: columns.map((c) => ({
        name: normalizeName(c.name),
        type: c.type,
        required: Boolean(c.required),
      })),
    };

    onCreate(payload);
  }, [isFormValid, tableName, tableDesc, columns, onCreate]);

  /* ---------- RENDER ---------- */
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
      <div className="bg-white w-1/2 max-w-2xl rounded-xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800">
            Create New Table
          </h3>
        </div>

        {/* Body */}
        <div className="px-6 py-6 space-y-6">
          {/* Table Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Table Name
            </label>
            <input
              value={tableName}
              onChange={(e) => {
                setTableName(e.target.value);
                setTouched((p) => ({ ...p, tableName: true }));
              }}
              placeholder="e.g. users, orders"
              className="w-full px-2 py-2 text-sm border rounded-lg border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#f2bd39]"
            />
            {tableNameError && (
              <p className="text-xs text-red-500 mt-1">{tableNameError}</p>
            )}
          </div>

          {/* Table Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={tableDesc}
              onChange={(e) => setTableDesc(e.target.value)}
              rows={3}
              placeholder="Optional description for this table"
              className="w-full px-2 py-2 text-sm border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#f2bd39]"
            />
          </div>

          {/* Columns */}
          <div>
            <h4 className="text-sm font-medium text-gray-800 mb-3">
              Columns
            </h4>

            <div className="bg-gray-100 border border-gray-300 rounded-lg m-2 p-2 space-y-3">
              {columns.map((col, i) => {
                const error = columnErrors[i];

                return (
                  <div key={i}>
                    <div className="flex gap-3 items-center">
                      {/* Type */}
                      <select
                        value={col.type || ""}
                        onChange={(e) => {
                          updateColumn(i, "type", e.target.value);
                          markColumnTouched(i);
                        }}
                        className="px-3 py-2 w-[120px] text-sm border border-gray-300 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#f2bd39]"
                      >
                        <option value="" disabled>
                          Select type
                        </option>
                        {DATA_TYPES.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>

                      {/* Name (ONLY CHANGE HERE) */}
                      <input
                        value={col.name}
                        placeholder="column_name"
                        onChange={(e) => {
                          updateColumn(
                            i,
                            "name",
                            e.target.value.replace(/\s+/g, "_")
                          );
                          markColumnTouched(i);
                        }}
                        className="px-3 py-2 flex-1 text-sm border border-gray-300 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#f2bd39]"
                      />

                      {/* Required */}
                      <select
                        value={col.required ? "true" : "false"}
                        onChange={(e) =>
                          updateColumn(i, "required", e.target.value === "true")
                        }
                        className="px-2 py-2 w-[100px] text-sm border border-gray-300 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#f2bd39]"
                      >
                        <option value="false">Optional</option>
                        <option value="true">Required</option>
                      </select>

                      {/* Remove */}
                      <button
                        onClick={() => removeColumn(i)}
                        className="h-9 w-9 flex items-center justify-center border rounded-lg text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    {error && (
                      <p className="text-xs text-red-500 mt-1 ml-1">
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Add Column */}
            <button
              onClick={addColumn}
              className="mt-4 w-full py-2 text-sm font-bold border border-dashed border-gray-300 rounded-lg hover:bg-[#e0aa2f] transition"
            >
              + Add column
            </button>

            {!hasRequiredColumn && (
              <p className="text-xs text-red-500 mt-2">
                At least one column must be required.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-4 bg-gray-50 flex justify-end gap-3">
          <button
            onClick={handleCreate}
            disabled={!isFormValid}
            className={`px-4 py-2 rounded-md font-semibold transition ${
              isFormValid
                ? "bg-[#f2bd39] hover:bg-[#e5ae2f] text-gray-900"
                : "bg-gray-300 cursor-not-allowed text-gray-600"
            }`}
          >
            Create Table
          </button>

          <button
            onClick={onClose}
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-100 transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateTableModal;
