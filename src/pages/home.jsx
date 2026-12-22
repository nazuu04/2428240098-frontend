import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  UsersRound,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/auth';

const currentYear = new Date().getFullYear();

export default function Home() {
  const { user } = useAuth();
  const [summary, setSummary] = useState({
    status: 'loading',
    total: null,
    totalVisits: null,
    monthVisits: null,
    message: '',
  });

  useEffect(() => {
    if (!user) return undefined;

    const controller = new AbortController();

    api.get('/patients/stats', { signal: controller.signal })
      .then(({ data }) => {
        const stats = data?.data ?? data;
        if (!Number.isFinite(stats?.totalPasien)) {
          throw new Error('Respons API tidak memuat jumlah data pasien.');
        }

        setSummary({
          status: 'ready',
          total: stats.totalPasien,
          totalVisits: stats.totalKunjungan ?? 0,
          monthVisits: stats.kunjunganBulanIni ?? 0,
          message: '',
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setSummary({
          status: 'error',
          total: null,
          totalVisits: null,
          monthVisits: null,
          message: error.response?.data?.message ?? error.message,
        });
      });

    return () => controller.abort();
  }, [user]);

  const displayStatus = user ? summary.status : 'locked';

  return (
    <main id="main-content" className="page-main">
      <div className="page-shell">
        <section className="hero" data-enter aria-labelledby="hero-title">
          <div className="hero-text">
            <p className="eyebrow"><span className="eyebrow-mark" /> Ruang kerja klinik</p>
            <h1 id="hero-title">Data pasien untuk klinik</h1>
            <div className="hero-actions">
              <Link to="/data" className="btn">
                Lihat data pasien <ArrowRight size={18} />
              </Link>
            </div>
          </div>

          <section className="home-summary" aria-labelledby="summary-title">
            <h2 id="summary-title">Ringkasan klinik</h2>
            <div className="summary-count-grid">
              <article className="summary-count">
                <div className="summary-icon"><UsersRound size={20} /></div>
                <div className="summary-count-info">
                  <span className="summary-value" aria-live="polite">
                    {displayStatus === 'loading' && '…'}
                    {displayStatus === 'ready' && summary.total}
                    {(displayStatus === 'error' || displayStatus === 'locked') && '—'}
                  </span>
                  <span className="summary-label">Pasien terdaftar</span>
                </div>
              </article>

              <article className="summary-count">
                <div className="summary-icon summary-icon-visits"><CalendarDays size={20} /></div>
                <div className="summary-count-info">
                  <span className="summary-value" aria-live="polite">
                    {displayStatus === 'loading' && '…'}
                    {displayStatus === 'ready' && summary.totalVisits}
                    {(displayStatus === 'error' || displayStatus === 'locked') && '—'}
                  </span>
                  <span className="summary-label">Total kunjungan</span>
                  {displayStatus === 'ready' && (
                    <span className="summary-note">{summary.monthVisits} kunjungan bulan ini</span>
                  )}
                </div>
              </article>
            </div>

            {summary.status === 'error' && (
              <p className="summary-error" role="status">
                Ringkasan belum dapat dimuat: {summary.message}
              </p>
            )}
          </section>
        </section>

        <footer className="footer">
          <span>Klinik Sehat</span>
          <span>© {currentYear} · NPM 2428240098</span>
        </footer>
      </div>
    </main>
  );
}
