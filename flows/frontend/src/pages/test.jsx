import React, { useEffect, useState } from "react";
import API from "../utils/api";
import axios from "axios";
import { CheckCircle2, CircleOff, ExternalLink, Activity, Hash } from 'lucide-react';

const Flows = () => {
  const flowBuilderURL = import.meta.env.VITE_FLOW_BUILDER_URL;

  const [flows,setFlows] = useState([]);


  useEffect(() => {
    const fetchFlows = async () => {
      try {
        const res = await axios.get(`${flowBuilderURL}/flows`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });

        const nodes = await res.data;
        setFlows(nodes.filter(n => n.type === 'tab'));
      } catch (err) {
        console.error("Failed to fetch flows:", err);
      }
    };
    fetchFlows();
  }, []);


  // const flows = [
  //   { title: "Conversation API", created: "04/05/2023" },
  //   { title: "Basic ContactPro", created: "03/09/2023" },
  //   { title: "Talk to a pharmacist", created: "03/09/2023" },
  //   { title: "Greetings Flow", created: "02/24/2023" },
  //   { title: "Refund Flow", created: "02/07/2023" },
  //   { title: "App Flow", created: "02/07/2023" },
  //   { title: "End Conversation (NPS)", created: "02/07/2023" },
  //   { title: "Offers & Discounts", created: "02/07/2023" },
  //   { title: "Conversational Orchestrator", created: "02/07/2023" },
  //   { title: "Loyalty Program (Arbahi)", created: "02/07/2023" },
  //   { title: "Find a pharmacy", created: "02/07/2023" },
  //   { title: "Change Language", created: "02/07/2023" },
  // ];
  const handleNodeRedSSO = async () => {
    try {
      const token = localStorage.getItem('token');
      const nodeRedUrl = `http://127.0.0.1:1881/?access_token=${token}`;
    // Option A: Open in new tab
    window.open(nodeRedUrl, '_blank');
    } catch (error) {
      console.error("SSO failed:", error);
    }
  };

  return (
<div className="page p-8 bg-gray-50 min-h-screen">
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {flows.map((flow) => (
      <div 
        key={flow.id} 
        className={`group bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col ${flow.disabled ? "bg-gray-50/50" : ""}`}
      >
        <div className="p-6 flex-grow">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-2">
              <div className={`p-2 rounded-lg ${flow.disabled ? "bg-gray-100 text-gray-400" : "bg-amber-100 text-amber-600"}`}>
                <Activity size={18} />
              </div>
              <h3 className="text-lg font-bold text-gray-800 truncate max-w-[150px]">
                {flow.label}
              </h3>
            </div>

            {/* Status with Lucide Icons */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
              flow.disabled 
                ? "bg-gray-200 text-gray-600" 
                : "bg-green-100 text-green-700"
            }`}>
              {flow.disabled ? (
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

          <div className="space-y-4">
            {/* Flow Info */}
            <p className="text-sm text-gray-500 leading-relaxed line-clamp-2 italic">
              {flow.info || "No description provided."}
            </p>
            
            <div className="flex items-center gap-2 text-xs font-mono text-gray-400">
              <Hash size={12} />
              <span>{flow.id}</span>
            </div>
          </div>
        </div>

        {/* Card Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 rounded-b-xl flex justify-between items-center">
          <div className="text-xs text-gray-400 font-medium">
            LAST PUBLISH: <span className="text-gray-600 block text-sm">{flow.lastPublish || "Never"}</span>
          </div>

          <button 
            onClick={() => handleNodeRedSSO(flow.id)} 
            className="flex items-center gap-2 bg-white border border-gray-300 hover:border-amber-500 hover:text-amber-600 text-gray-700 px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm active:transform active:scale-95"
          >
            <span>Open</span>
            <ExternalLink size={14} />
          </button>
        </div>
      </div>
    ))}
  </div>
</div>
  );
};

export default Flows;
