import { Navigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { Landing } from "../features/landing/Landing";

// Visitors see the landing page. Signed-in users go straight to their home page.
export const FrontPage = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return null;

  return isAuthenticated ? <Navigate to="/home" replace /> : <Landing />;
};
