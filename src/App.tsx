import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LanguageProvider } from './lib/i18n';
import { AuthProvider } from './hooks/useAuth';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { fetchNotices, fetchProductsCrops, fetchServices, fetchStories } from './lib/dataApi';

// Eagerly load all public pages, Booking, and Login so header navigation renders in < 10ms
import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { ServicesPage } from './pages/public/ServicesPage';
import { ProductsPage } from './pages/public/ProductsPage';
import { StoriesPage } from './pages/public/StoriesPage';
import { EnquiryPage } from './pages/public/EnquiryPage';
import { ContactPage } from './pages/public/ContactPage';
import { LoginPage } from './pages/auth/LoginPage';
import { BookServicePage } from './pages/farmer/BookServicePage';

// Lazy-load only heavy/staff portals (Farmer history, Dealer, Admin)
const FarmerLayout = lazy(() => import('./pages/farmer/FarmerLayout').then((m) => ({ default: m.FarmerLayout })));
const DashboardPage = lazy(() => import('./pages/farmer/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const MyBookingsPage = lazy(() => import('./pages/farmer/MyBookingsPage').then((m) => ({ default: m.MyBookingsPage })));
const MyEnquiriesPage = lazy(() => import('./pages/farmer/MyEnquiriesPage').then((m) => ({ default: m.MyEnquiriesPage })));
const NoticesPage = lazy(() => import('./pages/farmer/NoticesPage').then((m) => ({ default: m.NoticesPage })));
const ProfilePage = lazy(() => import('./pages/farmer/ProfilePage').then((m) => ({ default: m.ProfilePage })));

const DealerDashboardPage = lazy(() =>
  import('./pages/dealer/DealerDashboardPage').then((m) => ({ default: m.DealerDashboardPage }))
);

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminBookingsPage = lazy(() => import('./pages/admin/AdminBookingsPage').then((m) => ({ default: m.AdminBookingsPage })));
const AdminDealersPage = lazy(() => import('./pages/admin/AdminDealersPage').then((m) => ({ default: m.AdminDealersPage })));
const AdminServicesPage = lazy(() => import('./pages/admin/AdminServicesPage').then((m) => ({ default: m.AdminServicesPage })));
const AdminSlotsPage = lazy(() => import('./pages/admin/AdminSlotsPage').then((m) => ({ default: m.AdminSlotsPage })));
const AdminFarmersPage = lazy(() => import('./pages/admin/AdminFarmersPage').then((m) => ({ default: m.AdminFarmersPage })));
const AdminEnquiriesPage = lazy(() => import('./pages/admin/AdminEnquiriesPage').then((m) => ({ default: m.AdminEnquiriesPage })));
const AdminNoticesPage = lazy(() => import('./pages/admin/AdminNoticesPage').then((m) => ({ default: m.AdminNoticesPage })));

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
  }, [pathname, search]);
  return null;
}

function PageLoader() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm font-medium text-stone-500">
      Loading...
    </div>
  );
}

export function App() {
  // Warm public data cache immediately in background so all header tabs render instantaneously
  useEffect(() => {
    void Promise.all([fetchServices(), fetchProductsCrops(), fetchStories(), fetchNotices()]);
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <ScrollToTop />
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  {/* Public Routes (0ms instant switch) */}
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

                  {/* Direct No-Login Farmer Booking Routes (Unique per Service) */}
                  <Route path="/book" element={<div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><BookServicePage /></div>} />
                  <Route path="/book/:slug" element={<div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><BookServicePage /></div>} />
                  <Route path="/farmer/book" element={<div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><BookServicePage /></div>} />

                  {/* Dealer Routes */}
                  <Route
                    path="/dealer"
                    element={
                      <ProtectedRoute>
                        <DealerDashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Farmer Routes (Optional Login for History) */}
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
              </Suspense>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
