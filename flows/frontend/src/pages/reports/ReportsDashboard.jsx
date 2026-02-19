import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../utils/api";

const TABS = [
  "Conversation Reports",
  "User Reports",
  "Channel Reports",
  "Flow Reports",
];

const CHANNELS = ["All Channels", "WHATSAPP", "TELEGRAM", "WEB CHAT", "EMAIL"];
const STATUSES = ["All Status", "COMPLETED", "ABANDONED", "FAILED"];

// Columns configuration based on tab
const TAB_COLUMNS = {
  "Conversation Reports": [
    { key: "conversationId", label: "Conversation ID", align: "left" },
    { key: "user", label: "User Identity", align: "left" },
    { key: "channel", label: "Channel", align: "left" },
    { key: "duration", label: "Duration (min)", align: "left" },
    { key: "startedAt", label: "Started At", align: "left" },
    { key: "status", label: "Status", align: "left" },
  ],
  "User Reports": [
    { key: "user", label: "User Identity", align: "left" },
    {
      key: "totalConversations",
      label: "Total Conversations",
      align: "left",
    },
    { key: "completed", label: "Completed", align: "left" },
    { key: "abandoned", label: "Abandoned", align: "left" },
    { key: "failed", label: "Failed", align: "left" },
  ],
  "Channel Reports": [
    { key: "channel", label: "Channel", align: "left" },
    {
      key: "totalConversations",
      label: "Total Conversations",
      align: "left",
    },
    { key: "completed", label: "Completed", align: "left" },
    { key: "abandoned", label: "Abandoned", align: "left" },
    { key: "failed", label: "Failed", align: "left" },
  ],
  "Flow Reports": [
    { key: "flowName", label: "Flow Name", align: "left" },
    {
      key: "totalConversations",
      label: "Total Conversations",
      align: "left",
    },
    { key: "completed", label: "Completed", align: "left" },
    { key: "abandoned", label: "Abandoned", align: "left" },
    { key: "failed", label: "Failed", align: "left" },
  ],
};

const ReportsDashboard = () => {
  const [activeTab, setActiveTab] = useState(TABS[0]);
  const [selectedChannel, setSelectedChannel] = useState("All Channels");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [dateRange, setDateRange] = useState("");
  const [data, setData] = useState([]);
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const totalPages = Math.ceil(total / limit);

  // Parse date range input
  const parseDateRange = () => {
    if (!dateRange || !dateRange.includes("–")) return {};
    const [start, end] = dateRange.split("–").map((d) => d.trim());
    return {
      startDate: new Date(start).toISOString(),
      endDate: new Date(end).toISOString(),
    };
  };

  // Determine API endpoint per tab
  const getEndpoint = () => {
    switch (activeTab) {
      case "Conversation Reports":
        return "/conversations/conversations";
      case "User Reports":
        return "/conversations/users";
      case "Channel Reports":
        return "/conversations/channels";
      case "Flow Reports":
        return "/conversations/flows";
      default:
        return "/conversations/conversations";
    }
  };

  // Get unique key for row
  const getRowKey = (row) => {
    switch (activeTab) {
      case "Conversation Reports":
        return row._id;
      case "User Reports":
        return row.userId || row.user || JSON.stringify(row);
      case "Channel Reports":
        return row.channel || JSON.stringify(row);
      case "Flow Reports":
        return row.flowName || JSON.stringify(row);
      default:
        return row._id;
    }
  };

  const renderCell = (row, col) => {
    // 🔹 Make certain columns clickable depending on active tab
    const clickableCols = {
      "Conversation Reports": "conversationId",
      "User Reports": "user",
      "Channel Reports": "channel",
    };

    if (activeTab in clickableCols && col.key === clickableCols[activeTab]) {
      // Decide which identifier to use in URL (_id is safest)
      const identifier =
        row._id || row.conversationId || row.user || row.channel;

      return (
        <span
          onClick={() => navigate(`/conversation/${identifier}`)}
          className="text-black-600 hover:underline cursor-pointer font-bold"
        >
          {row[col.key] || identifier}
        </span>
      );
    }

    // 🔹 Status badge
    if (col.key === "status") {
      const statusColors = {
        COMPLETED: "bg-green-500",
        ABANDONED: "bg-yellow-500",
        DEFAULT: "bg-red-500",
      };

      return (
        <span
          className={`px-3 py-1 rounded-full text-white text-xs ${
            statusColors[row.status] || statusColors.DEFAULT
          }`}
        >
          {row.status ?? "-"}
        </span>
      );
    }

    // 🔹 Date formatting
    if (col.key === "startedAt") {
      return row.startedAt ? new Date(row.startedAt).toLocaleString() : "-";
    }

    // 🔹 Default: display cell value or "-"
    return row[col.key] ?? "-";
  };

  // Fetch data from API
  const fetchData = async () => {
    try {
      setLoading(true);
      const { startDate, endDate } = parseDateRange();
      const params = { page, limit };

      // Filters applicable for all tabs
      if (selectedStatus !== "All Status") params.status = selectedStatus;
      if (
        selectedChannel !== "All Channels" &&
        activeTab === "Conversation Reports"
      )
        params.channel = selectedChannel;
      if (startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      }

      const response = await API.get(getEndpoint(), { params });
      setData(response.data.data || []);
      setTotal(response.data.total || 0);
      setSelectedRows(new Set());
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab, page, limit, selectedChannel, selectedStatus, dateRange]);

  // Row selection handlers
  const toggleSelectRow = (key) => {
    setSelectedRows((prev) => {
      const newSet = new Set(prev);
      newSet.has(key) ? newSet.delete(key) : newSet.add(key);
      return newSet;
    });
  };

  const selectAllRows = () => {
    const allKeys = data.map((row) => getRowKey(row));
    if (selectedRows.size === data.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(allKeys));
    }
  };

  const columns = TAB_COLUMNS[activeTab];

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1">Reports Center</h2>
        <p className="text-sm text-gray-500">
          View and generate detailed reports based on selected tab.
        </p>
      </div>

      {/* Card */}
      <div className="bg-white p-6 rounded-xl shadow-md">
        {/* Tabs */}
        <div className="flex space-x-4 mb-6 border-b">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setPage(1);
              }}
              className={`px-5 py-2 font-semibold text-sm ${
                activeTab === tab
                  ? "bg-yellow-400 text-black rounded-t-lg"
                  : "text-gray-600"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Filters */}
        {/* <div className="flex flex-wrap gap-3 items-center mb-4">
          {activeTab === "Conversation Reports" && (
            <select
              value={selectedChannel}
              onChange={(e) => {
                setPage(1);
                setSelectedChannel(e.target.value);
              }}
              className="border rounded-md px-3 py-2 text-sm"
            >
              {CHANNELS.map((ch) => (
                <option key={ch}>{ch}</option>
              ))}
            </select>
          )}

          {(activeTab === "Conversation Reports" ||
            activeTab === "User Reports") && (
            <select
              value={selectedStatus}
              onChange={(e) => {
                setPage(1);
                setSelectedStatus(e.target.value);
              }}
              className="border rounded-md px-3 py-2 text-sm"
            >
              {STATUSES.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
          )}

          <input
            type="text"
            placeholder="Apr 20, 2026 – Apr 25, 2026"
            value={dateRange}
            onChange={(e) => {
              setPage(1);
              setDateRange(e.target.value);
            }}
            className="border rounded-md px-3 py-2 text-sm"
          />

          <button
            onClick={fetchData}
            className="ml-auto bg-yellow-400 hover:bg-yellow-500 px-4 py-2 rounded-lg font-semibold"
          >
            Generate Report
          </button>

          <select
            value={limit}
            onChange={(e) => {
              setPage(1);
              setLimit(Number(e.target.value));
            }}
            className="border rounded-md px-3 py-2 text-sm"
          >
            <option value={5}>5 per page</option>
            <option value={10}>10 per page</option>
            <option value={20}>20 per page</option>
          </select>
        </div> */}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm border-collapse">
            <thead className="bg-gray-100 border-b">
              <tr>
                <th className="p-3">
                  <input
                    type="checkbox"
                    checked={
                      selectedRows.size === data.length && data.length > 0
                    }
                    onChange={selectAllRows}
                  />
                </th>
                {columns.map((col) => (
                  <th key={col.key} className={`p-3 text-${col.align}`}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={columns.length + 1} className="text-center p-6">
                    Loading...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="text-center p-6">
                    No data found
                  </td>
                </tr>
              ) : (
                data.map((row) => {
                  const rowKey = getRowKey(row);
                  return (
                    <tr key={rowKey} className="hover:bg-gray-50">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedRows.has(rowKey)}
                          onChange={() => toggleSelectRow(rowKey)}
                        />
                      </td>
                      {columns.map((col) => (
                        <td key={col.key} className={`p-3 text-${col.align}`}>
                          {renderCell(row, col)}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex justify-between items-center mt-4">
          <span className="text-sm text-gray-600">
            Page {page} of {totalPages || 1}
          </span>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((prev) => prev - 1)}
              className="px-3 py-1 border rounded disabled:opacity-50"
            >
              Previous
            </button>
            <button
              disabled={page === totalPages || totalPages === 0}
              onClick={() => setPage((prev) => prev + 1)}
              className="px-3 py-1 border rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportsDashboard;
