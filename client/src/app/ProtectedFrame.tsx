import { Fragment } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";

// The one check for every page that needs a login.
export const ProtectedFrame = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
    // TODO: update to have a loading component
  }

  if (!user) return <Navigate to="/login" replace />;

  // a page never carries over from one user to the next
  return (
    <Fragment key={user.id}>
      <Outlet />
    </Fragment>
  );
};
