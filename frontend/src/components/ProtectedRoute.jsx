import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext.jsx";

// Wraps any route that requires a logged-in (or guest) user. Shows nothing
// while the initial session check is running (avoids a flash of the login
// page before we know someone's already authenticated), then redirects to
// the landing page if there's truly no user.
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/" replace />;

  return children;
}
