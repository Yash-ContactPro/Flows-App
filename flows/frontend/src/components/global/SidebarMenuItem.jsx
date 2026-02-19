import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import * as Icons from "lucide-react";

const SidebarMenuItem = ({
  item,
  userRole,
  openMenus,
  onToggleMenu,
  level,
  isCollapsed,
}) => {
  const location = useLocation();
  const hasChildren = !!item.children;

  if (item.roles && !item.roles.includes(userRole)) return null;

  // =========================
  // Icon Handling
  // Supports string (lucide-react) or React component (SVG/PNG)
  // =========================
  let IconComponent = null;
  if (item.icon) {
    if (typeof item.icon === "string") {
      IconComponent = Icons[item.icon]; // lucide-react icon
    } else if (typeof item.icon === "function" || typeof item.icon === "object") {
      IconComponent = item.icon; // React component (SVG/PNG)
    }
  }

  const open = openMenus[level] === item.title;

  const handleClick = () => {
    if (hasChildren) {
      onToggleMenu(item.title, level, hasChildren);
    }
  };

  return (
    <div className="menu-wrapper w-full relative group">
      {item.path ? (
        <NavLink
          to={item.path}
          end={!item.children} // 👈 key line
          title={item.title}
          className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}
        >
          <div className="menu-item-content">
            {IconComponent && <IconComponent size={18} className="flex-shrink-0" />}
            {!isCollapsed && (
              <span className="whitespace-nowrap">{item.title}</span>
            )}
          </div>
        </NavLink>
      ) : (
        <button
          onClick={handleClick}
          className={`menu-item ${open ? "open" : ""}`}
        >
          <div className="menu-item-content">
            {IconComponent && <IconComponent size={18} className="flex-shrink-0" />}
            {!isCollapsed && (
              <>
                <span className="whitespace-nowrap">{item.title}</span>
              </>
            )}
          </div>
          {!isCollapsed && hasChildren && (
            <ChevronDown
              className={`menu-chevron transition-transform ${
                open ? "rotate-180" : ""
              }`}
              size={16}
            />
          )}
        </button>
      )}

      {/* TOOLTIP HERE: Outside the NavLink/Button but inside the relative wrapper */}
      {isCollapsed && (
        <div 
          className="
            pointer-events-none 
            fixed          
            left-[80px]      
            mt-[-0px]     
            text-white 
            text-sm 
            rounded-md 
            opacity-0 
            group-hover:opacity-100 
            transition-opacity 
            z-[9999]          
            whitespace-nowrap 
            shadow-xl
            custom-tool-tip
          "
        >
          {item.title}
          <div className="absolute left-[-4px] top-1/2 -translate-y-1/2 w-2 h-2 bg-[#F2BD39] rotate-45" />
        </div>
      )}

      {/* Submenu: Hidden if sidebar is collapsed */}
      {!isCollapsed && hasChildren && (
        <div className={`submenu ${open ? "open" : ""}`}>
          {item.children.map((child) => (
            <SidebarMenuItem
              key={child.title}
              item={child}
              userRole={userRole}
              openMenus={openMenus}
              onToggleMenu={onToggleMenu}
              level={level + 1}
              isCollapsed={isCollapsed}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default SidebarMenuItem;
