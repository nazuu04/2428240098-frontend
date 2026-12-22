import { Routes, Route, Link } from 'react-router-dom';
import Navbar from './components/navbar';
import Home from './pages/home';
import DataList from './pages/DataList';
import AuthPage from './pages/AuthPage';
import ProtectedRoute from './components/ProtectedRoute';
import DoctorList from './pages/DoctorList';

function NotFoundPage() {
  return (
    <main id="main-content" className="page-main auth-check">
      <div className="state">
        <p className="eyebrow"><span className="eyebrow-mark" /> 404</p>
        <h1>Halaman tidak ditemukan</h1>
        <p className="page-lead">Tautan yang Anda buka tidak tersedia di ruang kerja Klinik Sehat.</p>
        <div className="hero-actions">
          <Link to="/" className="btn">Kembali ke beranda</Link>
          <Link to="/data" className="btn btn-secondary">Buka data pasien</Link>
        </div>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route
          path="/data"
          element={(
            <ProtectedRoute>
              <DataList />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/doctors"
          element={(
            <ProtectedRoute>
              <DoctorList />
            </ProtectedRoute>
          )}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}