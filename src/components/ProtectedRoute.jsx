import { Navigate, useLocation } from 'react-router-dom';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/auth';

export default function ProtectedRoute({ children }) {
  const { user, loading, authError, retryAuth } = useAuth();
  const location = useLocation();

  if (loading) {
    return <main id="main-content" className="page-main auth-check" role="status">Memeriksa sesi akun…</main>;
  }
  if (authError) {
    return (
      <main id="main-content" className="page-main auth-check">
        <div className="state error" role="alert">
          <AlertTriangle size={28} />
          <strong>Sesi belum dapat diperiksa</strong>
          <span>{authError}</span>
          <button type="button" className="btn-small" onClick={() => retryAuth()}>
            <RefreshCw size={16} /> Coba lagi
          </button>
        </div>
      </main>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}
