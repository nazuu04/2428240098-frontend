import { NavLink } from 'react-router-dom';
import { HeartPulse, Home, LogOut, Stethoscope, Users, UserRound } from 'lucide-react';
import { useAuth } from '../context/auth';

export default function Navbar() {
  const { user, signOut } = useAuth();

  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
      <nav className="navbar" aria-label="Navigasi utama">
        <NavLink to="/" end className="brand" aria-label="Klinik Sehat, beranda">
          <span className="brand-mark"><HeartPulse size={21} strokeWidth={2.2} /></span>
          <span>Klinik Sehat</span>
        </NavLink>
        <div className="nav-links">
          <NavLink
            to="/"
            end
            aria-label="Beranda"
            className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
          >
            <Home size={17} />
            <span className="nav-label">Beranda</span>
          </NavLink>
          <NavLink
            to="/data"
            aria-label="Data pasien"
            className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
          >
            <Users size={17} />
            <span className="nav-label">Data pasien</span>
          </NavLink>
          <NavLink
            to="/doctors"
            aria-label="Koleksi dokter"
            className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
          >
            <Stethoscope size={17} />
            <span className="nav-label">Dokter</span>
          </NavLink>
        </div>
        {user ? (
          <div className="nav-session">
            <span className="npm-badge"><UserRound size={15} /> <span>{user.nama}</span></span>
            <button type="button" className="nav-logout" onClick={signOut}>
              <LogOut size={16} /><span>Keluar</span>
            </button>
          </div>
        ) : (
          <NavLink
            to="/login"
            className={({ isActive }) => isActive ? 'nav-link active nav-auth' : 'nav-link nav-auth'}
            aria-label="Masuk ke akun"
          >
            <UserRound size={17} />
            <span className="nav-label">Masuk</span>
          </NavLink>
        )}
      </nav>
    </header>
  );
}