import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import UserDashboardPage from './pages/UserDashboardPage';
import TextAnalysisPage from './pages/TextAnalysisPage';
import AnalysisResultsPage from './pages/AnalysisResultsPage';
import ModerationHistoryPage from './pages/ModerationHistoryPage';
import ModeratorDashboardPage from './pages/ModeratorDashboardPage';
import ReviewDetailsPage from './pages/ReviewDetailsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import UserManagementPage from './pages/UserManagementPage';
import PolicyConfigurationPage from './pages/PolicyConfigurationPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';
import ClientSimulatorPage from './pages/ClientSimulatorPage';

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading SafeText AI...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Pages */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Authenticated SaaS Workspace */}
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<UserDashboardPage />} />
            <Route path="/analyze" element={<TextAnalysisPage />} />
            <Route path="/client-demo" element={<ClientSimulatorPage />} />
            <Route path="/results/:id" element={<AnalysisResultsPage />} />
            <Route path="/history" element={<ModerationHistoryPage />} />
            <Route path="/settings" element={<ProfileSettingsPage />} />

            {/* Moderator + Admin Routes */}
            <Route
              path="/moderator"
              element={
                <ProtectedRoute allowedRoles={['moderator', 'admin']}>
                  <ModeratorDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/moderator/review/:id"
              element={
                <ProtectedRoute allowedRoles={['moderator', 'admin']}>
                  <ReviewDetailsPage />
                </ProtectedRoute>
              }
            />

            {/* Admin-Only Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/policies"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <PolicyConfigurationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
