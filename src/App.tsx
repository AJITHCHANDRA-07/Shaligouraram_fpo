import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './lib/i18n';
import { AuthProvider } from './hooks/useAuth';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { ServicesPage } from './pages/public/ServicesPage';
import { ProductsPage } from './pages/public/ProductsPage';
import { StoriesPage } from './pages/public/StoriesPage';
import { EnquiryPage } from './pages/public/EnquiryPage';
import { ContactPage } from './pages/public/ContactPage';
import { LoginPage } from './pages/auth/LoginPage';

import { FarmerLayout } from './pages/farmer/FarmerLayout';
import { DashboardPage } from './pages/farmer/DashboardPage';
import { BookServicePage } from './pages/farmer/BookServicePage';
import { MyBookingsPage } from './pages/farmer/MyBookingsPage';
import { MyEnquiriesPage } from './pages/farmer/MyEnquiriesPage';
import { NoticesPage } from './pages/farmer/NoticesPage';
import { ProfilePage } from './pages/farmer/ProfilePage';

import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminDealersPage } from './pages/admin/AdminDealersPage';
import { AdminServicesPage } from './pages/admin/AdminServicesPage';
import { AdminSlotsPage } from './pages/admin/AdminSlotsPage';
import { AdminFarmersPage } from './pages/admin/AdminFarmersPage';
import { AdminEnquiriesPage } from './pages/admin/AdminEnquiriesPage';
import { AdminNoticesPage } from './pages/admin/AdminNoticesPage';
import { DealerDashboardPage } from './pages/dealer/DealerDashboardPage';

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/services/:slug" element={<ServicesPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/stories" element={<StoriesPage />} />
                <Route path="/enquiry" element={<EnquiryPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/dealer/login" element={<LoginPage defaultRole="dealer" />} />
                <Route path="/admin/login" element={<LoginPage defaultRole="admin" />} />

                {/* Dealer Routes (handles pending approval & request form internally) */}
                <Route
                  path="/dealer"
                  element={
                    <ProtectedRoute>
                      <DealerDashboardPage />
                    </ProtectedRoute>
                  }
                />

                {/* Farmer Routes (Zero 3D) */}
                <Route
                  path="/farmer"
                  element={
                    <ProtectedRoute>
                      <FarmerLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<DashboardPage />} />
                  <Route path="book" element={<BookServicePage />} />
                  <Route path="bookings" element={<MyBookingsPage />} />
                  <Route path="enquiries" element={<MyEnquiriesPage />} />
                  <Route path="notices" element={<NoticesPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                {/* Staff Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminBookingsPage />} />
                  <Route path="dealers" element={<AdminDealersPage />} />
                  <Route path="services" element={<AdminServicesPage />} />
                  <Route path="slots" element={<AdminSlotsPage />} />
                  <Route path="farmers" element={<AdminFarmersPage />} />
                  <Route path="enquiries" element={<AdminEnquiriesPage />} />
                  <Route path="notices" element={<AdminNoticesPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
