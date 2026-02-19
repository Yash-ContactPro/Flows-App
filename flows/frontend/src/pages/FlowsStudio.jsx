import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

/**
 * FlowsStudio
 * ------------
 * This page component embeds the Node-RED editor from express backend page /api/studio inside an iframe.
 * It supports:
 *  - Opening a specific Node-RED flow using route param (:flowID)
 *  - Avoiding unnecessary iframe reloads when the same flow is selected
 *  - Fullscreen toggle for an immersive editing experience
 */

const FlowsStudio = () => {
  const { flowID: routeFlowId } = useParams();
  const [currentFlowId, setCurrentFlowId] = useState(null);
  const iframeRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (routeFlowId) {
      setCurrentFlowId(routeFlowId);

      // Remove flowID from URL without reloading
      navigate("/studio", { replace: true });
    }
  }, [routeFlowId, navigate]);

  const iframeSrc = currentFlowId
    ? `/flows-api/#flow/${currentFlowId}`
    : `/flows-api/`;

  const toggleFullscreen = () => {
    const container = document.querySelector(".flows-studio");

    if (!isFullscreen) {
      if (container.requestFullscreen) {
        container.requestFullscreen();
      } else if (container.webkitRequestFullscreen) {
        container.webkitRequestFullscreen();
      } else if (container.msRequestFullscreen) {
        container.msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    }
  };

  // Listen for fullscreen changes
  useState(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("msfullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener(
        "webkitfullscreenchange",
        handleFullscreenChange
      );
      document.removeEventListener(
        "msfullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  return (
    <div
      className="flows-studio"
      style={{ position: "relative", width: "100%", height: "91dvh" }}
    >
      <button
        onClick={toggleFullscreen}
        style={{
          background: "#F2BD39",
          position: "absolute",
          top: "11px",
          left: "12px",
          zIndex: 50,
          cursor: "pointer",
          padding: "4px 12px",
        }}
        className="flex items-center gap-2 hover:bg-[#d49f1b] backdrop-blur-sm text-white transition-all duration-200 group"
      >
        <svg
          className="w-4 h-4 transition-transform duration-200 group-hover:scale-110"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          {isFullscreen ? (
            // Minimize icon
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 9l-6 6m0 0l6 6m-6-6h12M15 15l6-6m0 0l-6-6m6 6H9"
            />
          ) : (
            // Fullscreen icon
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
            />
          )}
        </svg>
        <span className="text-sm">{isFullscreen ? "Exit" : "Full Screen"}</span>
      </button>

      <iframe
        className="studio-frame"
        ref={iframeRef}
        src={iframeSrc}
        frameBorder="0"
        style={{ width: "100%", height: "100%", border: "none" }}
      ></iframe>
    </div>
  );
};

export default FlowsStudio;
