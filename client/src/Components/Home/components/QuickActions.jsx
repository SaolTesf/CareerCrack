import React from "react";
import { Link } from "react-router-dom";

const ACTIONS = [
  ["Add application", "/applications?new=1"],
  ["Add problem", "/problems"],
  ["Upload document", "/documents"],
  ["Import applications", "/import-export"],
  ["View calendar", "/calendar"],
];

export const QuickActions = () => (
  <nav className="hm-quick-actions" aria-label="Quick actions">
    {ACTIONS.map(([label, href]) => (
      <Link className="hm-button" key={label} to={href}>
        {label}
      </Link>
    ))}
  </nav>
);
