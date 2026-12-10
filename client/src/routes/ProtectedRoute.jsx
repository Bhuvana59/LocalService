import { Navigate, Outlet } from 'react-router-dom';
import { useAuth, getRedirectPathByRole } from '../context/AuthContext';

/**
 * Route guard that checks whether the user is logged in
 * and optionally whether their role is in `allowedRoles`.
 */
export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Logged in, but wrong role -> send them to their own dashboard/home
    return <Navigate to={getRedirectPathByRole(user.role)} replace />;
  }

  return children || <Outlet />;
}
