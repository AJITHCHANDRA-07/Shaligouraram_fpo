import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LanguageProvider } from './lib/i18n';
import { AuthProvider } from './hooks/useAuth';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { HomePage } from './pages/public/HomePage';

// Lazy-load secondary, auth, farmer, dealer, and admin routes for instant initial load
const AboutPage = lazy(() => import('./pages/public/AboutPage').then((m) => ({ default: m.AboutPage })));
const ServicesPage = lazy(() => import('./pages/public/ServicesPage').then((m) => ({ default: m.ServicesPage })));
const ProductsPage = lazy(() => import('./pages/public/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const StoriesPage = lazy(() => import('./pages/public/StoriesPage').then((m) => ({ default: m.StoriesPage })));
const EnquiryPage = lazy(() => import('./pages/public/EnquiryPage').then((m) => ({ default: m.EnquiryPage })));
const ContactPage = lazy(() => import('./pages/public/ContactPage').then((m) => ({ default: m.ContactPage })));
const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));

const FarmerLayout = lazy(() => import('./pages/farmer/FarmerLayout').then((m) => ({ default: m.FarmerLayout })));
const DashboardPage = lazy(() => import('./pages/farmer/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const BookServicePage = lazy(() => import('./pages/farmer/BookServicePage').then((m) => ({ default: m.BookServicePage })));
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

                  {/* Dealer Routes */}
                  <Route
                    path="/dealer"
                    element={
                      <ProtectedRoute>
                        <DealerDashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Direct No-Login Farmer Booking Routes */}
                  <Route path="/book" element={<div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><BookServicePage /></div>} />
                  <Route path="/farmer/book" element={<div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><BookServicePage /></div>} />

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
