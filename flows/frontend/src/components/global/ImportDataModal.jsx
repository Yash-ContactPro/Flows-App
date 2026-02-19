import React, { useState, useEffect, useRef } from "react";
import API from "../../utils/api";
import Papa from "papaparse";

const ImportDataModal = ({
  open,
  columns = [],
  tableName,
  onClose,
  onSuccess,
}) => {
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);
  const modalRef = useRef(null);

  /* -------------------- HELPERS -------------------- */
  const formatTableName = (name = "") =>
    name
      .replace(/^usr_/, "")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const normalizeHeader = (str) =>
    str
      ?.trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "");

  const normalizeValue = (val) => {
    if (val === undefined || val === "") return null;
    if (typeof val === "string" && /^\d+\.?\d*E[+-]?\d+$/.test(val)) {
      val = Number(val).toFixed(0);
    }
    if (typeof val === "string") val = val.trim();
    return val;
  };

  /* -------------------- ESC & OUTSIDE CLICK -------------------- */
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };

    const handleClickOutside = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target)) onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open, onClose]);

  /* -------------------- FILE HANDLER -------------------- */
  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  /* -------------------- UPLOAD HANDLER -------------------- */
  const handleUpload = () => {
    if (!file) return;

    setLoading(true);
    setErrors([]);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data;
        const validRows = [];
        const rowErrors = [];

        if (!rows.length) {
          setErrors(["CSV is empty"]);
          setLoading(false);
          return;
        }

        const csvHeaderMap = {};
        Object.keys(rows[0]).forEach((header) => {
          csvHeaderMap[normalizeHeader(header)] = header;
        });

        rows.forEach((row, idx) => {
          const rowData = {};
          let rowValid = true;

          columns.forEach((col) => {
            if (["id", "_id"].includes(col.name.toLowerCase())) return;

            const csvKey = csvHeaderMap[normalizeHeader(col.name)];
            const rawValue = csvKey ? row[csvKey] ?? null : null;
            const value = normalizeValue(rawValue);

            if (col.required && (value === null || value === "")) {
              rowValid = false;
              rowErrors.push(`Row ${idx + 2}: ${col.name} is required`);
            }

            rowData[col.name] = value;
          });

          if (rowValid) validRows.push(rowData);
        });

        if (rowErrors.length > 0) {
          setErrors(rowErrors);
          setLoading(false);
          return;
        }

        (async () => {
          try {
            await API.post(`/tables/${tableName}/bulk-insert`, validRows);
            onSuccess?.();
            onClose();
          } catch (err) {
            setErrors([err.response?.data?.error || err.message]);
          } finally {
            setLoading(false);
          }
        })();
      },
      error: (err) => {
        setErrors([err.message]);
        setLoading(false);
      },
    });
  };

  /* -------------------- DOWNLOAD TEMPLATE -------------------- */
  const handleDownloadTemplate = () => {
    if (!columns.length) return;

    const headerRow = columns.map((col) => col.name);
    const csv = Papa.unparse([headerRow]);

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${tableName}-template.csv`;
    link.click();
  };

  /* -------------------- CONDITIONAL RENDER -------------------- */
  if (!open) return null;

  /* -------------------- UI -------------------- */
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40">
      <div
        ref={modalRef}
        className="bg-white rounded-xl w-full max-w-md mt-24 flex flex-col max-h-[70vh] overflow-hidden"
      >
        <h3 className="text-lg font-semibold px-6 pt-6 mb-4">
          Import Data for {formatTableName(tableName)}
        </h3>

        <div className="px-6 flex-1 overflow-y-auto">
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileChange}
            className="w-full border border-gray-300 rounded px-3 py-2 mb-2"
          />

          {/* DOWNLOAD TEMPLATE LINK BELOW INPUT */}
          <span
            onClick={handleDownloadTemplate}
            className="
    text-black-600 
    hover:text-black-800 
    hover:underline 
    cursor-pointer 
    text-extrabold 
    mb-4 
    inline-block 
    focus:outline-none 
    focus:ring-2 
    focus:ring-blue-300 
    rounded
  "
          >
            Download Template
          </span>

          {errors.length > 0 && (
            <div className="text-red-600 text-sm mb-4">
              {errors.map((e, i) => (
                <div key={i}>{e}</div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="border px-4 py-2 rounded bg-gray-200 hover:bg-gray-300"
          >
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={loading}
            className="bg-[#f2bd39] px-4 py-2 rounded font-semibold hover:bg-[#e0a72c] disabled:opacity-50"
          >
            {loading ? "Uploading..." : "Upload"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImportDataModal;
