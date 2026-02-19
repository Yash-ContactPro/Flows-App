/* -------------------- CSV EXPORT HELPER -------------------- */
export const exportToCSV = (tableName, columns = [], records = []) => {
  if (!records.length || !columns.length) return;

  // Use column names as headers
  const headers = columns.map((c) => c.name);

  // Map records into CSV rows
  const rows = records.map((row) =>
    headers.map((header) => {
      let value = row[header];
      if (value === null || value === undefined) return "";
      if (typeof value === "object") value = JSON.stringify(value);
      return `"${String(value).replace(/"/g, '""')}"`; // Escape quotes
    })
  );

  // Combine headers and rows
  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

  // Create blob and trigger download
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${tableName}.csv`;
  link.click();
};
