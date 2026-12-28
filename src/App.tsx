import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LanguageProvider } from './lib/i18n';
import { AuthProvider } from './hooks/useAuth';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { fetchHomeSlides, fetchNotices, fetchProductsCrops, fetchServices, fetchStories } from './lib/dataApi';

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
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminSlidesPage } from './pages/admin/AdminSlidesPage';
import { AdminDealersPage } from './pages/admin/AdminDealersPage';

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

function GlobalSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false;
    let rafId = 0;
    let lenisInstance: { destroy: () => void; raf: (t: number) => void } | null = null;

    import('lenis').then((lenisMod) => {
      if (cancelled) return;
      const Lenis = lenisMod.default;
      const lenis = new Lenis({
        lerp: 0.09,
        smoothWheel: true,
        wheelMultiplier: 1,
      });
      lenisInstance = lenis;
      const raf = (time: number) => {
        lenis.raf(time);
        rafId = requestAnimationFrame(raf);
      };
      rafId = requestAnimationFrame(raf);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      lenisInstance?.destroy();
    };
  }, []);
  return null;
}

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

function AppShell() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin') && pathname !== '/admin/login';

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip">
      {!isAdminRoute && <Navbar />}
      <main className={`w-full min-w-0 flex-1 ${!isAdminRoute ? 'pb-16 md:pb-0' : ''}`}>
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

            {/* Dedicated Staff Admin Dashboard (Service Tracking + Image Upload only) */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminBookingsPage />} />
              <Route path="slides" element={<AdminSlidesPage />} />
              <Route path="dealers" element={<AdminDealersPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {!isAdminRoute && <Footer />}
    </div>
  );
}

export function App() {
  // Warm public data cache immediately in background so all header tabs render instantaneously
  useEffect(() => {
    void Promise.all([fetchHomeSlides(), fetchServices(), fetchProductsCrops(), fetchStories(), fetchNotices()]);
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <GlobalSmoothScroll />
          <ScrollToTop />
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
