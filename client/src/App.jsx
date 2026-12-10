import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import PublicNavbar from './components/PublicNavbar';
import ProviderSidebar from './components/ProviderSidebar';
import AdminSidebar from './components/AdminSidebar';
import Footer from './components/Footer';
import LoginRegisterPage from './pages/LoginRegisterPage';
import HomePage from './pages/HomePage';
import ProviderDashboardPage from './pages/ProviderDashboardPage';
import ProviderRequestsPage from './pages/ProviderRequestsPage';
import ProviderServicesPage from './pages/ProviderServicesPage';
import ProviderProfilePage from './pages/ProviderProfilePage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminComplaintsPage from './pages/AdminComplaintsPage';
import ServicesPage from './pages/ServicesPage';
import FaqPage from './pages/FaqPage';
import ContactPage from './pages/ContactPage';

const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));

function PublicLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <PublicNavbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

function ProviderLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface">
      <ProviderSidebar />
      <main className="flex-1 p-gutter-md sm:p-gutter-lg">{children}</main>
    </div>
  );
}

function AdminLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface">
      <AdminSidebar />
      <main className="flex-1 p-gutter-md sm:p-gutter-lg">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Built Screens */}
          <Route path="/login" element={<LoginRegisterPage />} />
          <Route
            path="/"
            element={
              <PublicLayout>
                <HomePage />
              </PublicLayout>
            }
          />

          {/* Public Routes */}
          <Route
            path="/services"
            element={
              <PublicLayout>
                <ServicesPage />
              </PublicLayout>
            }
          />
          <Route
            path="/faq"
            element={
              <PublicLayout>
                <FaqPage />
              </PublicLayout>
            }
          />
          <Route
            path="/contact"
            element={
              <PublicLayout>
                <ContactPage />
              </PublicLayout>
            }
          />

          {/* Protected Provider Routes */}
          <Route element={<ProtectedRoute allowedRoles={['provider']} />}>
            <Route
              path="/provider/dashboard"
              element={
                <ProviderLayout>
                  <ProviderDashboardPage />
                </ProviderLayout>
              }
            />
            <Route
              path="/provider/requests"
              element={
                <ProviderLayout>
                  <ProviderRequestsPage />
                </ProviderLayout>
              }
            />
            <Route
              path="/provider/services"
              element={
                <ProviderLayout>
                  <ProviderServicesPage />
                </ProviderLayout>
              }
            />
            <Route
              path="/provider/profile"
              element={
                <ProviderLayout>
                  <ProviderProfilePage />
                </ProviderLayout>
              }
            />
          </Route>

          {/* Protected Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route
              path="/admin/users"
              element={
                <AdminLayout>
                  <AdminUsersPage />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/complaints"
              element={
                <AdminLayout>
                  <AdminComplaintsPage />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/dashboard"
              element={
                <AdminLayout>
                  <Suspense
                    fallback={
                      <div role="status" className="text-body-md text-light-on-surface-variant">
                        Loading admin dashboard…
                      </div>
                    }
                  >
                    <AdminDashboardPage />
                  </Suspense>
                </AdminLayout>
              }
            />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
