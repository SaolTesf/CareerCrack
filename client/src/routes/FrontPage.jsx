import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Landing } from "../pages/Landing/Landing";

// Visitors see the landing page. Signed-in users go straight to their home page.
export const FrontPage = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return null;

  return isAuthenticated ? <Navigate to="/home" replace /> : <Landing />;
};
