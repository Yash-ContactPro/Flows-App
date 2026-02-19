import React, { useState } from "react";
import TablesSidebar from "../components/global/TablesSidebar";
import FlowsTable from "../components/global/FlowsTable";
import API from "../utils/api";
import { exportToCSV } from "../utils/csvExport";

const FlowsTablesPage = () => {
  const [selectedTable, setSelectedTable] = useState(null);
  const [records, setRecords] = useState([]);
  const [columns, setColumns] = useState([]);
  const [openInsertModal, setOpenInsertModal] = useState(false);
  const [editRecord, setEditRecord] = useState(null);

  /* -------------------- FETCH RECORDS -------------------- */
  const fetchRecords = async (tableName) => {
    try {
      const res = await API.get(`/tables/${tableName}/records`);
      const data = res.data || {};
      const records = Array.isArray(data.records) ? data.records : [];
      const columns = Array.isArray(data.columns) ? data.columns : [];
      setRecords(records);
      setColumns(columns);
      return columns;
    } catch (err) {
      console.error(err);
      setRecords([]);
      setColumns([]);
      return [];
    }
  };

  /* -------------------- TABLE SELECT -------------------- */
  const handleTableSelect = async (table) => {
    const cols = await fetchRecords(table.fullName);
    setSelectedTable({
      ...table,
      schema: { columns: cols },
    });
  };

  /* -------------------- INSERT RECORD -------------------- */
  const handleInsertRecord = () => {
    setEditRecord(null);
    setOpenInsertModal(true);
  };

  /* -------------------- EXPORT DATA -------------------- */
  const handleExportData = () => {
    if (!selectedTable) return;
    exportToCSV(selectedTable.fullName, columns, records);
  };

  return (
    <div className="page">
      <div className="mb-6">
        <h2 className="text-2xl font-bold">Flows Tables</h2>
        <p className="text-sm text-gray-500">Manage your tables and records.</p>
      </div>

      <div className="flex h-[calc(100vh-220px)] gap-6">
        {/* Sidebar */}
        <div className="w-[288px] bg-white shadow rounded-lg overflow-y-auto overflow-x-hidden">
          <TablesSidebar
            selectedTable={selectedTable}
            onTableSelect={handleTableSelect}
            onInsertRecord={handleInsertRecord}
            onExportData={handleExportData}
            tbaleColumns={selectedTable?.schema?.columns || []}
          />
        </div>

        {/* Main Table */}
        <div className="flex-1 overflow-auto">
          {selectedTable ? (
            <FlowsTable
              tableName={selectedTable.fullName}
              columns={selectedTable.schema?.columns || []}
              records={records}
              onRecordInserted={() => fetchRecords(selectedTable.fullName)}
              openInsertModal={openInsertModal}
              setOpenInsertModal={setOpenInsertModal}
              editRecord={editRecord}
              setEditRecord={setEditRecord}
            />
          ) : (
            <div className="h-full flex items-center justify-center bg-white rounded-lg shadow">
              <p className="text-gray-500">Select a table to view records</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FlowsTablesPage;
