import React, { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { ProtectedRoute } from "./routes/ProtectedRoute";
import { LoginSignup } from "./components/LoginSignUp/LoginSignup";
import { Home } from "./components/Home/Home";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Navbar } from "./components/Navbar/Navbar";
import Problems from "./components/Problems/Problems";
import Dashboard from "./components/Tracker/Dashboard";
import Applications from "./components/Tracker/Applications";
import ApplicationDetail from "./components/Tracker/ApplicationDetail";
import Calendar from "./components/Tracker/Calendar";
import Companies from "./components/Tracker/Companies";
import Contacts from "./components/Tracker/Contacts";
import Documents from "./components/Tracker/Documents";
import ImportExport from "./components/Tracker/ImportExport";
import { Settings } from "./pages/Settings/Settings";

function AppRouter() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const showNavbar = isAuthenticated && location.pathname !== "/login";

  const [isNavbarMinimized, setIsNavbarMinimized] = useState(false);

  return (
    <>
      <div
        className={
          (showNavbar ? "main-content-navbar " : "main-content ") +
          (isNavbarMinimized ? "minimized" : "")
        }
      >
        {showNavbar && (
          <Navbar
            isMinimized={isNavbarMinimized}
            setIsMinimized={setIsNavbarMinimized}
          />
        )}
        <Routes>
          <Route path="/login" element={<LoginSignup />} />
          <Route
            path="/home"
            element={
              <ProtectedRoute>
                <Home />
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/problems"
            element={
              <ProtectedRoute>
                <Problems />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications/:id"
            element={
              <ProtectedRoute>
                <ApplicationDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications"
            element={
              <ProtectedRoute>
                <Applications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/calendar"
            element={
              <ProtectedRoute>
                <Calendar />
              </ProtectedRoute>
            }
          />
          <Route
            path="/companies"
            element={
              <ProtectedRoute>
                <Companies />
              </ProtectedRoute>
            }
          />
          <Route
            path="/contacts"
            element={
              <ProtectedRoute>
                <Contacts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/documents"
            element={
              <ProtectedRoute>
                <Documents />
              </ProtectedRoute>
            }
          />
          <Route
            path="/import-export"
            element={
              <ProtectedRoute>
                <ImportExport />
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            }
          />
        </Routes>
      </div>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
