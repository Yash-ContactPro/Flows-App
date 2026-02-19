import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  CircleOff,
  ExternalLink,
  Activity,
  Hash,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import API from "../utils/api";

/**
 * Enterprise fetching logic moved outside the component.
 * This can easily be moved to a /hooks/useFlows.js file later.
 */
const fetchFlows = async () => {
  console.log("refreshed")
  const res = await API.get("/flows", { withCredentials: true });
  // Robustness check: ensure we always return an array
  return Array.isArray(res.data?.flows) ? res.data.flows : [];
};

const Flows = () => {
  const navigate = useNavigate();

  // TanStack Query Hook
  const {
    data: flows = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["flows"],
    queryFn: fetchFlows,
    // Settings
    refetchInterval: 30000, // Background refresh every 30 seconds
    staleTime: 0, // Immediate update on render
    retry: 3, // Retry 3 times on failure
    refetchOnWindowFocus: true,
  });

  const handleNodeRedSSO = (flowId) => {
    if (!flowId) return;
    navigate(`/studio/${encodeURIComponent(flowId)}`);
  };

  // Initial "Hard" Loading State (Only on first mount)
  if (isLoading) {
    return (
      <div className="page">
        <div className="header">
          <h1>Flows</h1>
        </div>
        <div className="flex justify-center items-center py-20">
          <div className="flex flex-col items-center gap-3">
            <RefreshCw className="animate-spin text-blue-600" size={32} />
            <p className="text-gray-600 font-medium">Synchronizing Flows...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="header">
        <div className="flex items-center gap-4">
          <h1>Flows</h1>
          {/* Subtle indicator for background refreshes */}
          {isFetching && !isLoading && (
            <RefreshCw className="animate-spin text-gray-400" size={16} />
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="btn-secondary flex justify-center items-center gap-3"
            type="button"
          >
            <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
            Sync Now
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-start gap-3">
          <AlertCircle className="text-red-600 mt-0.5" size={20} />
          <div className="flex-1">
            <p className="text-red-800 font-medium">Connection Error</p>
            <p className="text-red-700 text-sm">
              We couldn't reach the server. Showing last cached data.
            </p>
          </div>
          <button
            onClick={() => refetch()}
            className="text-red-600 hover:text-red-700 text-sm font-bold underline"
          >
            Try Again
          </button>
        </div>
      )}

      <div className="grid-wrapper">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(420px,1fr))] gap-5">
          {flows.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-12 border-2 border-dashed border-gray-200 rounded-xl">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <Activity className="text-gray-300" size={32} />
              </div>
              <p className="text-gray-500 font-medium">
                No active flows found.
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Create a flow in the Studio to get started.
              </p>
            </div>
          ) : (
            flows.map((flow) => (
              <FlowCard key={flow.id} flow={flow} onOpen={handleNodeRedSSO} />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Extracted Sub-component for better performance (Memoization)
 */
const FlowCard = React.memo(({ flow, onOpen }) => {
  const isDisabled = flow.disabled;

  return (
    <div
      className={`card transition-all duration-200 hover:border-blue-300 hover:shadow-sm ${isDisabled ? "opacity-75" : ""}`}
    >
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-gray-900">{flow.label}</h3>

        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
            isDisabled
              ? "bg-gray-200 text-gray-600"
              : "bg-green-100 text-green-700"
          }`}
        >
          {isDisabled ? (
            <>
              <CircleOff size={14} />
              <span>Disabled</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={14} />
              <span>Active</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-2">
        <Hash size={12} />
        <span className="font-mono">{flow.id}</span>
      </div>

      <div className="card-footer flex items-center justify-between">
        <span className="text-xs text-gray-500">
          {isDisabled ? "Enable to use" : "Ready to run"}
        </span>
        <button
          onClick={() => onOpen(flow.id)}
          className="open-btn flex justify-center items-center"
          type="button"
          title="Open Flow"
        >
          Open
          <ExternalLink size={14} className="ml-1.5" />
        </button>
      </div>
    </div>
  );
});

export default Flows;
