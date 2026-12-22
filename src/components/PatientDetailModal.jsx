import { useEffect } from 'react';
import {
  Activity, CalendarDays, ClipboardList, MapPin, Pencil, Stethoscope, X,
} from 'lucide-react';
import {
  calculateAgeLabel,
  formatDateLong,
  formatDateShort,
  formatRelativeDays,
  getDoctorFrequencyBreakdown,
  getLatestVisitDate,
  getVisitTier,
} from '../utils/patientHelpers';

export default function PatientDetailModal({ patient, onClose, onOpenHistory, onEdit }) {
  useEffect(() => {
    if (!patient) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [patient, onClose]);

  if (!patient) return null;

  const visits = patient.visits ?? [];
  const visitCount = visits.length;
  const tier = getVisitTier(visitCount);
  const latestVisit = getLatestVisitDate(visits);
  const doctorBreakdown = getDoctorFrequencyBreakdown(visits);
  const recentVisits = [...visits]
    .sort((a, b) => new Date(b.tanggal || 0) - new Date(a.tanggal || 0))
    .slice(0, 3);
  const initial = String(patient.nama || '?').charAt(0).toUpperCase();

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="patient-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-detail-title"
      >
        <div className="patient-detail-head">
          <div className="patient-detail-identity">
            <span className="avatar avatar-lg" aria-hidden="true">{initial}</span>
            <div>
              <p className="eyebrow"><span className="eyebrow-mark" /> Profil rekam medis</p>
              <h2 id="patient-detail-title">{patient.nama}</h2>
              <p className="patient-detail-meta">
                <span>RM: <strong>{patient.noRekamMedis}</strong></span>
                <span>·</span>
                <span>{patient.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}</span>
                <span>·</span>
                <span>Usia {calculateAgeLabel(patient.tanggalLahir)}</span>
              </p>
            </div>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Tutup detail pasien">
            <X size={18} />
          </button>
        </div>

        <div className="patient-detail-grid">
          <div className="detail-info-card">
            <span className="detail-label"><CalendarDays size={14} /> Tanggal lahir</span>
            <strong>{formatDateLong(patient.tanggalLahir)}</strong>
          </div>
          <div className="detail-info-card">
            <span className="detail-label"><Stethoscope size={14} /> Dokter utama</span>
            <strong>
              {patient.assignedDoctor?.nama
                ? `${patient.assignedDoctor.nama} (${patient.assignedDoctor.spesialis})`
                : 'Belum ditentukan'}
            </strong>
          </div>
          <div className="detail-info-card detail-info-wide">
            <span className="detail-label"><MapPin size={14} /> Alamat</span>
            <strong>{patient.alamat || 'Alamat belum dicatat'}</strong>
          </div>
        </div>

        <div className="detail-visit-box">
          <div className="detail-visit-top">
            <div>
              <span className="detail-label"><Activity size={14} /> Riwayat &amp; frekuensi kunjungan</span>
              <div className="detail-visit-count">
                <strong>{visitCount} kali berkunjung</strong>
                <span className={`visit-tier-pill ${tier.tone}`}>{tier.label}</span>
              </div>
            </div>
            {latestVisit && (
              <div className="detail-last-visit">
                <span>Terakhir berkunjung</span>
                <strong>{formatDateShort(latestVisit)} ({formatRelativeDays(latestVisit)})</strong>
              </div>
            )}
          </div>

          {doctorBreakdown.length > 0 && (
            <div className="visit-doctor-chips">
              {doctorBreakdown.map((doc) => (
                <span className="visit-doctor-chip" key={doc.id}>
                  {doc.nama} <strong>{doc.count}×</strong>
                </span>
              ))}
            </div>
          )}

          {recentVisits.length > 0 ? (
            <ul className="detail-recent-list">
              {recentVisits.map((v, i) => (
                <li key={v._id ?? i}>
                  <span className="detail-recent-date">{formatDateShort(v.tanggal)}</span>
                  <span className="detail-recent-text">{v.keluhan}{v.diagnosa ? ` — ${v.diagnosa}` : ''}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="detail-empty">Pasien belum memiliki catatan kunjungan.</p>
          )}
        </div>

        <div className="patient-detail-actions">
          <button
            type="button"
            className="btn-small"
            onClick={() => {
              onClose();
              onOpenHistory(patient);
            }}
          >
            <ClipboardList size={16} /> Kelola riwayat kunjungan ({visitCount}×)
          </button>
          <button
            type="button"
            className="btn-quiet"
            onClick={() => {
              onClose();
              onEdit(patient);
            }}
          >
            <Pencil size={15} /> Ubah data pasien
          </button>
        </div>
      </section>
    </div>
  );
}
