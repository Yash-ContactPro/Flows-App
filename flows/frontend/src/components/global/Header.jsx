import React, { use, useEffect } from "react";
import TopLogo from "../../assets/flows_logo.svg";
import UserAccountMenu from "../user-account-menu/UserAccountMenu";
import { useAuth } from "../../context/AuthContext.jsx";

const Header = () => {
  const { isAuthenticated } = useAuth();

  const authenticated = isAuthenticated();




  return (
    <header className="top-bar flex items-center justify-between">
      {/* Right side */}
      <div className="brand">
        <img src={TopLogo} alt="Flows Logo" className="top-image" />
        <span>Flows</span>
      </div>
      {/* Right side */}
      {authenticated && <div className="relative flex items-center">
        <UserAccountMenu />
      </div>}

    </header>
  );
};

export default Header;
