
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { Toaster } from '@/components/ui/toaster';
import { Helmet } from 'react-helmet';

// Auth Pages
import Login from '@/pages/Login';
import Register from '@/pages/Register';

// User Pages
import UserDashboard from '@/pages/user/Dashboard';
import UserPosters from '@/pages/user/Posters';
import UserDownloads from '@/pages/user/Downloads';

// Admin Pages
import AdminDashboard from '@/pages/admin/Dashboard';
import AdminCategories from '@/pages/admin/Categories';
import AdminPosters from '@/pages/admin/Posters';
import AdminPlans from '@/pages/admin/Plans'; // Added
import AdminUsers from '@/pages/admin/Users';

// Protected Route
import ProtectedRoute from '@/components/ProtectedRoute';

function App() {
  return (
    <>
      <Helmet>
        <title>Poster Subscription Platform</title>
        <meta name="description" content="Download premium posters with our subscription platform" />
      </Helmet>
      <Router>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            
            {/* User Routes */}
            <Route path="/user/dashboard" element={
              <ProtectedRoute allowedRoles={['free', 'paid']}>
                <UserDashboard />
              </ProtectedRoute>
            } />
            <Route path="/user/posters" element={
              <ProtectedRoute allowedRoles={['free', 'paid']}>
                <UserPosters />
              </ProtectedRoute>
            } />
            <Route path="/user/downloads" element={
              <ProtectedRoute allowedRoles={['free', 'paid']}>
                <UserDownloads />
              </ProtectedRoute>
            } />
            
            {/* Admin Routes */}
            <Route path="/admin/dashboard" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            } />
            <Route path="/admin/categories" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminCategories />
              </ProtectedRoute>
            } />
            <Route path="/admin/posters" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPosters />
              </ProtectedRoute>
            } />
            <Route path="/admin/plans" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPlans />
              </ProtectedRoute>
            } />
            <Route path="/admin/users" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUsers />
              </ProtectedRoute>
            } />
            
            <Route path="/" element={<Navigate to="/login" replace />} />
          </Routes>
          <Toaster />
        </AuthProvider>
      </Router>
    </>
  );
}

export default App;
