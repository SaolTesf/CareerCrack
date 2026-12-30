import { useState } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { ProtectedRoute } from "./ProtectedRoute";
import { LoginSignup } from "../features/auth/LoginSignup";
import { Home } from "../features/home/Home";
import { AuthProvider, useAuth } from "../features/auth/AuthContext";
import { Navbar } from "./Navbar";
import Problems from "../features/problems/Problems";
import Dashboard from "../features/dashboard/Dashboard";
import Applications from "../features/applications/Applications";
import ApplicationDetail from "../features/applications/ApplicationDetail";
import Calendar from "../features/calendar/Calendar";
import Companies from "../features/companies/Companies";
import Contacts from "../features/contacts/Contacts";
import Documents from "../features/documents/Documents";
import ImportExport from "../features/transfer/ImportExport";
import { Settings } from "../features/settings/Settings";
import { NotFound } from "./NotFound";
// Last, because the order of the imports is the order of the styles: the landing
// page borrows some of the app's, which would otherwise move ahead of the rest.
import { FrontPage } from "./FrontPage";

function AppRouter() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const isFrontPage = location.pathname === "/";
  const showNavbar =
    isAuthenticated && !isFrontPage && location.pathname !== "/login";

  const [isNavbarMinimized, setIsNavbarMinimized] = useState(false);

  return (
    <>
      <div
        className={
          // The front page uses the full width, without the app's margins.
          isFrontPage
            ? undefined
            : (showNavbar ? "main-content-navbar " : "main-content ") +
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
          <Route path="/" element={<FrontPage />} />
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
          <Route path="*" element={<NotFound />} />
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
