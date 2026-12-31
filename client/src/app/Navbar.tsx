import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  FaHome,
  FaBriefcase,
  FaClipboardList,
  FaCog,
  FaTachometerAlt,
  FaCalendarAlt,
  FaBuilding,
  FaAddressBook,
  FaFileAlt,
  FaExchangeAlt,
} from "react-icons/fa";
import logo from "../shared/assets/CareerCrack-logo530.png";
import open from "../shared/assets/ui/open.png";
import minimize from "../shared/assets/ui/minimize.png";
import close from "../shared/assets/ui/close.png";
import openHover from "../shared/assets/ui/open-hover.png";
import minimizeHover from "../shared/assets/ui/minimize-hover.png";
import closeHover from "../shared/assets/ui/close-hover.png";
import "./Navbar.css";

export const Navbar = ({
  isMinimized,
  setIsMinimized,
}: {
  isMinimized: boolean;
  setIsMinimized: (isMinimized: boolean) => void;
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const location = useLocation();
  const selected = (path: string) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const navbarImage =
    (isMinimized ? "open" : "minimize") +
    "-" +
    (isHovered ? "hover" : "nohover");

  const navModetoPng = new Map([
    ["open-nohover", open],
    ["minimize-nohover", minimize],
    ["close-nohover", close],
    ["open-hover", openHover],
    ["minimize-hover", minimizeHover],
    ["close-hover", closeHover],
  ]);

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  const handleNavbarToggle = () => {
    setIsMinimized(!isMinimized);
  };

  return (
    <nav
      id="main-navbar"
      className={"navbar " + (isMinimized ? "minimized" : "")}
    >
      <div className="navHeader">
        <div className="nav-control">
          <button
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onClick={handleNavbarToggle}
            aria-controls="main-navbar"
          >
            <img src={navModetoPng.get(navbarImage)} alt="navbar control" />
          </button>
        </div>
        <div className="logo-name">
          <img src={logo} alt="CareerCrack Logo" height="30px" />
          {!isMinimized && <span>CareerCrack</span>}
        </div>
      </div>
      <hr className="line-separator" />
      <div className="links">
        <Link to="/home" className={selected("/home") ? "selected" : ""}>
          <FaHome />
          {!isMinimized && <span>Home</span>}
        </Link>
        <Link
          to="/dashboard"
          className={selected("/dashboard") ? "selected" : ""}
        >
          <FaTachometerAlt />
          {!isMinimized && <span>Dashboard</span>}
        </Link>
        <Link
          to="/applications"
          className={selected("/applications") ? "selected" : ""}
        >
          <FaBriefcase />
          {!isMinimized && <span>Applications</span>}
        </Link>
        <Link
          to="/calendar"
          className={selected("/calendar") ? "selected" : ""}
        >
          <FaCalendarAlt />
          {!isMinimized && <span>Calendar</span>}
        </Link>
        <Link
          to="/companies"
          className={selected("/companies") ? "selected" : ""}
        >
          <FaBuilding />
          {!isMinimized && <span>Companies</span>}
        </Link>
        <Link
          to="/contacts"
          className={selected("/contacts") ? "selected" : ""}
        >
          <FaAddressBook />
          {!isMinimized && <span>Contacts</span>}
        </Link>
        <Link
          to="/documents"
          className={selected("/documents") ? "selected" : ""}
        >
          <FaFileAlt />
          {!isMinimized && <span>Documents</span>}
        </Link>
        <Link
          to="/import-export"
          className={selected("/import-export") ? "selected" : ""}
        >
          <FaExchangeAlt />
          {!isMinimized && <span>Import / Export</span>}
        </Link>
        <Link
          to="/problems"
          className={selected("/problems") ? "selected" : ""}
        >
          <FaClipboardList />
          {!isMinimized && <span>Problems</span>}
        </Link>
        <Link
          to="/settings"
          className={selected("/settings") ? "selected" : ""}
        >
          <FaCog />
          {!isMinimized && <span>Settings</span>}
        </Link>
      </div>
    </nav>
  );
};
