import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { LoginSignup } from './Components/LoginSignUp/LoginSignup';
import { Home } from './Components/Home/Home';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './Components/Navbar/Navbar';
import Problems from './Components/Problems/Problems';
import Dashboard from './Components/Tracker/Dashboard';
import Applications from './Components/Tracker/Applications';
import ApplicationDetail from './Components/Tracker/ApplicationDetail';
import Calendar from './Components/Tracker/Calendar';
import Companies from './Components/Tracker/Companies';
import Contacts from './Components/Tracker/Contacts';
import Documents from './Components/Tracker/Documents';
import ImportExport from './Components/Tracker/ImportExport';

function AppRouter() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const showNavbar = isAuthenticated && location.pathname !== '/login';

  const [isNavbarMinimized, setIsNavbarMinimized] = useState(false);

  return (
    <>
      <div className={(showNavbar ? 'main-content-navbar ' : 'main-content ') + (isNavbarMinimized ? 'minimized' : '')}>
        { showNavbar && (
          <Navbar 
            isMinimized={isNavbarMinimized}
            setIsMinimized={setIsNavbarMinimized}
          />
        )}
        <Routes>
          <Route path='/login' element={<LoginSignup />} />
          <Route 
            path='/home'
            element={
              <ProtectedRoute>
                <Home />
              </ProtectedRoute>
            }
          />
          <Route path='/' element={<Navigate to="/dashboard" replace />} />
          <Route
            path='/dashboard'
            element={<ProtectedRoute><Dashboard /></ProtectedRoute>}
          />
          <Route
            path='/problems'
            element={
              <ProtectedRoute>
                <Problems />
              </ProtectedRoute>
            }
          />
          <Route path='/applications/:id' element={<ProtectedRoute><ApplicationDetail /></ProtectedRoute>} />
          <Route path='/applications' element={<ProtectedRoute><Applications /></ProtectedRoute>} />
          <Route path='/calendar' element={<ProtectedRoute><Calendar /></ProtectedRoute>} />
          <Route path='/companies' element={<ProtectedRoute><Companies /></ProtectedRoute>} />
          <Route path='/contacts' element={<ProtectedRoute><Contacts /></ProtectedRoute>} />
          <Route path='/documents' element={<ProtectedRoute><Documents /></ProtectedRoute>} />
          <Route path='/import-export' element={<ProtectedRoute><ImportExport /></ProtectedRoute>} />

          <Route
            path='/settings'
            element={
              <ProtectedRoute>
                <div>Put Settings Component Here</div>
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
