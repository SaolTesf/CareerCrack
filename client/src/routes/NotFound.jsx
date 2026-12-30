import { Link } from "react-router-dom";
import "../components/Tracker/tracker.css";

export const NotFound = () => (
  <main className="tr-page">
    <h1>Page not found</h1>
    <p>There is no page at this address.</p>
    <Link className="cc-button primary" to="/">
      Go to the start page
    </Link>
  </main>
);
