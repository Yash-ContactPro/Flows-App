import React, { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  ResponsiveContainer,
} from "recharts";

const DATE_RANGES = ["Last 5 Days", "Last 10 Days", "Last 30 Days"];
const CHANNELS = ["All Channels", "WhatsApp", "Web Chat", "Email"];

const messagesPerConversation = [
  { label: "1", value: 2 },
  { label: "2-3", value: 8 },
  { label: "4-5", value: 20 },
  { label: "6-7", value: 14 },
  { label: "8-9", value: 7 },
  { label: "10+", value: 3 },
];

const conversationsPerUser = [
  { label: "1", value: 5 },
  { label: "2", value: 25 },
  { label: "3", value: 15 },
  { label: "4", value: 7 },
  { label: "5+", value: 1 },
];

const conversationDuration = [
  { label: "0-1", value: 7 },
  { label: "1-2", value: 30 },
  { label: "2-3", value: 18 },
  { label: "3-4", value: 15 },
  { label: "4-5", value: 6 },
  { label: "6+", value: 2 },
];

const userConversationOverview = [
  { name: "1-2 Conversations", value: 50, color: "#fbbf24" }, // yellow-400
  { name: "2-3 Conversations", value: 35, color: "#f59e0b" }, // yellow-500
  { name: "4+ Conversations", value: 15, color: "#d97706" }, // yellow-600
];

const AnalyticsDashboard = () => {
  const [selectedDateRange, setSelectedDateRange] = useState(DATE_RANGES[0]);
  const [selectedChannel, setSelectedChannel] = useState(CHANNELS[0]);

  return (
    <>
      {/* Header with title left, dropdowns right */}
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
        <h2 className="text-2xl font-bold">Analytics Dashboard</h2>
        <div className="flex gap-3">
          <select
            className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400 bg-white"
            value={selectedDateRange}
            onChange={(e) => setSelectedDateRange(e.target.value)}
          >
            {DATE_RANGES.map((range) => (
              <option key={range} value={range}>
                {range}
              </option>
            ))}
          </select>
          <select
            className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400 bg-white"
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
          >
            {CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary cards: 2 rows, 2 cards per row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-lg p-4 shadow-sm flex items-center gap-3">
          <div className="text-yellow-400 text-2xl">💬</div>
          <div>
            <div className="text-xs font-semibold text-gray-500">Total</div>
            <div className="text-lg font-bold">100 Conversations</div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-sm flex items-center gap-3">
          <div className="text-yellow-400 text-2xl">💬</div>
          <div>
            <div className="text-xs font-semibold text-gray-500">Avg. Messages per</div>
            <div className="text-xs font-semibold text-gray-500 mb-1">Conversation</div>
            <div className="text-lg font-bold">7.5</div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-sm flex items-center gap-3">
          <div className="text-yellow-400 text-2xl">⏱️</div>
          <div>
            <div className="text-xs font-semibold text-gray-500">Avg. conversation</div>
            <div className="text-xs font-semibold text-gray-500 mb-1">Duration (min)</div>
            <div className="text-lg font-bold">3.2</div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-sm flex items-center gap-3">
          <div className="text-yellow-400 text-2xl">📊</div>
          <div>
            <div className="text-xs font-semibold text-gray-500">Active Users</div>
            <div className="text-lg font-bold">85</div>
          </div>
        </div>
      </div>

      {/* Charts grid: 2 rows, 2 charts per row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {/* Messages per conversation */}
        <div className="bg-white rounded-lg p-4 shadow-sm">
          <h3 className="font-semibold mb-3">Messages per conversation</h3>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart
              data={messagesPerConversation}
              margin={{ top: 20, right: 20, left: 0, bottom: 0 }}
            >
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#4B5563" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#4B5563" }} />
              <Tooltip />
              <Bar dataKey="value" fill="#fbbf24" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Conversations per user */}
        <div className="bg-white rounded-lg p-4 shadow-sm">
          <h3 className="font-semibold mb-3">Conversations per user</h3>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart
              data={conversationsPerUser}
              margin={{ top: 20, right: 20, left: 0, bottom: 0 }}
            >
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#4B5563" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#4B5563" }} />
              <Tooltip />
              <Bar dataKey="value" fill="#fbbf24" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Conversation duration */}
        <div className="bg-white rounded-lg p-4 shadow-sm">
          <h3 className="font-semibold mb-3">Conversation duration (min)</h3>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart
              data={conversationDuration}
              margin={{ top: 20, right: 20, left: 0, bottom: 0 }}
            >
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#4B5563" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#4B5563" }} />
              <Tooltip />
              <Bar dataKey="value" fill="#fbbf24" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* User Conversation Overview (Pie) */}
        <div className="bg-white rounded-lg p-4 shadow-sm flex flex-col items-center">
          <h3 className="font-semibold mb-3">User Conversation Overview</h3>
          <ResponsiveContainer width={160} height={160}>
            <PieChart>
              <Pie
                data={userConversationOverview}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={70}
                innerRadius={40}
                paddingAngle={4}
                label={({ name, percent }) =>
                  `${name}: ${(percent * 100).toFixed(0)}%`
                }
              >
                {userConversationOverview.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" height={36} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );
};

export default AnalyticsDashboard;
