import { useState, useEffect } from "react";
import { sidebarMenu } from "../../utils/sidebarConfig.js";
import SidebarMenuItem from "./SidebarMenuItem";
import { useAuth } from "../../context/AuthContext";
import { LogOut, ChevronLeft, ChevronRight } from "lucide-react";
import API from "../../utils/api";

const Sidebar = () => {
  const { user, logout } = useAuth();
  const [openMenus, setOpenMenus] = useState({});
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [version, setVersion] = useState("1.0.0"); // default fallback

  // -----------------------------------
  // Fetch Version Dynamically
  // -----------------------------------
  useEffect(() => {
    const fetchVersion = async () => {
      try {
        const { data } = await API.get("/settings/theme");

        if (data.success && data.data?.VERSION) {
          setVersion(data.data.VERSION);
        }
      } catch (error) {
        console.error("Failed to fetch app version:", error);
        // keep fallback version
      }
    };

    fetchVersion();
  }, []);

  // -----------------------------------
  // Handle Nested Menu Toggle
  // -----------------------------------
  const handleToggleMenu = (title, level, hasChildren) => {
    if (isCollapsed) setIsCollapsed(false);

    setOpenMenus((prev) => {
      const newState = { ...prev };

      if (prev[level] === title) {
        delete newState[level];

        if (hasChildren) {
          let childLevel = level + 1;
          while (newState[childLevel] !== undefined) {
            delete newState[childLevel];
            childLevel++;
          }
        }
      } else {
        newState[level] = title;

        let childLevel = level + 1;
        while (newState[childLevel] !== undefined) {
          delete newState[childLevel];
          childLevel++;
        }
      }

      return newState;
    });
  };

  return (
    <aside
      style={{ maxHeight: "94.7dvh" }}
      className={`flex flex-col bg-black h-screen transition-all duration-300 ease-in-out border-r border-gray-800 sticky top-0 relative z-[100]
      ${isCollapsed ? "w-20" : "w-64"}`}
    >
      {/* Toggle Button */}
      <div
        className={`p-4 flex items-center flex-shrink-0 ${
          isCollapsed ? "justify-center" : "justify-end"
        }`}
      >
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="cursor-pointer w-10 h-10 flex items-center justify-center bg-[#2c2c2c] text-white rounded-[10px] hover:bg-[#3d3d3d] transition-colors shadow-lg border border-gray-700"
        >
          {isCollapsed ? (
            <ChevronRight size={24} />
          ) : (
            <ChevronLeft size={24} />
          )}
        </button>
      </div>

      <div className="flex flex-col justify-between h-full">
        {/* Menu */}
        <nav
          className={`flex-1 space-y-1 px-3 mt-2 custom-scrollbar 
          ${isCollapsed ? "overflow-visible" : "overflow-y-auto overflow-x-hidden"}`}
        >
          {sidebarMenu.map((item) => (
            <SidebarMenuItem
              key={item.title}
              item={item}
              userRole={user?.role?.name}
              openMenus={openMenus}
              onToggleMenu={handleToggleMenu}
              level={0}
              isCollapsed={isCollapsed}
            />
          ))}
        </nav>

        {/* Logout + Version */}
        <div className="p-3 border-t border-gray-800 flex-shrink-0">
          <button
            className="cursor-pointer menu-item w-full flex items-center justify-between"
            onClick={logout}
          >
            {/* Left: Icon + Text */}
            <div className="menu-item-content flex items-center gap-3">
              <LogOut size={20} className="flex-shrink-0" />
              {!isCollapsed && (
                <span className="whitespace-nowrap">Logout</span>
              )}
            </div>

            {/* Right: Version */}
            {!isCollapsed && (
              <span className="text-xs text-gray-400 whitespace-nowrap">
                V.{version}
              </span>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
