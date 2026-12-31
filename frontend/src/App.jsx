import { Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { StationProvider } from './context/StationContext';
import { AdminRoute, ProtectedRoute } from './components/layout/RouteGuards';

import LandingPage from './pages/LandingPage';
import SignupPage from './pages/SignupPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SavedLocationsPage from './pages/SavedLocationsPage';
import HistoryForecastsPage from './pages/HistoryForecastsPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';
import AdminPipelinePage from './pages/AdminPipelinePage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <StationProvider>
            <Routes>
              {/* Public Routes (Figures 1–3) */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/login" element={<LoginPage />} />

              {/* Authenticated User Routes (Figures 4–7) */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/locations"
                element={
                  <ProtectedRoute>
                    <SavedLocationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <HistoryForecastsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfileSettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin-Only Route (Figure 8 — 403 for standard users) */}
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminPipelinePage />
                  </AdminRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </StationProvider>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}
