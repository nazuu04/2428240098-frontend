import { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowUpDown, CalendarDays, CheckCircle2, ClipboardList, Clock,
  Pencil, Plus, Save, Search, Stethoscope, Trash2, X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/auth';
import {
  formatDateLong,
  formatDateShort,
  formatRelativeDays,
  getDoctorFrequencyBreakdown,
  getLatestVisitDate,
  getTodayDateString,
  getVisitTier,
} from '../utils/patientHelpers';

function buildInitialForm(patient, visitToEdit = null) {
  const today = getTodayDateString();
  if (visitToEdit) {
    const rawDate = visitToEdit.tanggal ? String(visitToEdit.tanggal).slice(0, 10) : today;
    return {
      dokter: visitToEdit.dokter?._id ?? visitToEdit.dokter ?? patient.assignedDoctor?._id ?? '',
      tanggal: rawDate,
      keluhan: visitToEdit.keluhan ?? '',
      diagnosa: visitToEdit.diagnosa ?? '',
    };
  }
  return {
    dokter: patient.assignedDoctor?._id ?? '',
    tanggal: today,
    keluhan: '',
    diagnosa: '',
  };
}

export default function VisitHistory({ patient, onClose, onUpdated }) {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorError, setDoctorError] = useState('');
  const [editingVisitId, setEditingVisitId] = useState(null);
  const [values, setValues] = useState(() => buildInitialForm(patient));
  const [errors, setErrors] = useState({});
  const [requestError, setRequestError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [visitQuery, setVisitQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const visits = useMemo(() => patient.visits ?? [], [patient.visits]);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/doctors', { signal: controller.signal })
      .then(({ data }) => {
        const collection = data.data ?? data;
        if (!Array.isArray(collection)) throw new Error('Respons API tidak memuat daftar dokter.');
        setDoctors(collection);
        setDoctorError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setDoctorError(error.response?.data?.message ?? error.message ?? 'Daftar dokter tidak dapat dimuat.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDoctors(false);
      });
    return () => controller.abort();
  }, []);

  const totalVisits = visits.length;
  const tier = getVisitTier(totalVisits);
  const latestVisitDate = useMemo(() => getLatestVisitDate(visits), [visits]);
  const doctorFrequency = useMemo(() => getDoctorFrequencyBreakdown(visits), [visits]);

  const orderedVisits = useMemo(() => {
    const chronological = visits
      .map((visit, index) => ({
        visit,
        index,
        time: visit?.tanggal ? new Date(visit.tanggal).getTime() : 0,
      }))
      .sort((a, b) => a.time - b.time || a.index - b.index)
      .map((item, idx) => ({
        ...item.visit,
        visitNumber: idx + 1,
      }));

    const directed = sortOrder === 'newest' ? [...chronological].reverse() : chronological;
    const term = visitQuery.trim().toLowerCase();
    if (!term) return directed;
    return directed.filter((entry) => {
      const text = [
        entry.keluhan,
        entry.diagnosa,
        entry.dokter?.nama,
        entry.dokter?.spesialis,
        formatDateLong(entry.tanggal),
      ].filter(Boolean).join(' ').toLowerCase();
      return text.includes(term);
    });
  }, [visits, sortOrder, visitQuery]);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setRequestError('');
    setStatusMessage('');
  };

  const startEditVisit = (visit) => {
    setEditingVisitId(visit._id);
    setValues(buildInitialForm(patient, visit));
    setErrors({});
    setRequestError('');
    setStatusMessage('');
  };

  const cancelEditVisit = () => {
    setEditingVisitId(null);
    setValues(buildInitialForm(patient));
    setErrors({});
    setRequestError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    const today = getTodayDateString();
    const next = {};
    if (!values.dokter) next.dokter = 'Pilih dokter pemeriksa.';
    if (!values.tanggal) next.tanggal = 'Tanggal kunjungan wajib diisi.';
    if (values.tanggal && values.tanggal > today) next.tanggal = 'Tanggal kunjungan tidak boleh melebihi hari ini.';
    if (!values.keluhan.trim()) next.keluhan = 'Keluhan pasien wajib diisi.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setRequestError('');
    setStatusMessage('');
    try {
      const payload = {
        dokter: values.dokter,
        tanggal: values.tanggal,
        keluhan: values.keluhan.trim(),
        diagnosa: values.diagnosa.trim(),
      };
      const { data } = editingVisitId
        ? await api.put(`/patients/${patient._id}/kunjungan/${editingVisitId}`, payload)
        : await api.post(`/patients/${patient._id}/kunjungan`, payload);
      const updatedPatient = data.data;
      const updatedVisits = updatedPatient.riwayatKunjungan ?? [];
      setEditingVisitId(null);
      setValues(buildInitialForm(patient));
      setErrors({});
      setStatusMessage(
        editingVisitId
          ? 'Catatan kunjungan berhasil diperbarui.'
          : `Kunjungan ke-${updatedVisits.length} berhasil dicatat.`
      );
      onUpdated(updatedPatient);
    } catch (error) {
      setRequestError(error.response?.data?.message ?? error.message ?? 'Kunjungan tidak dapat disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const deleteVisit = async (visit) => {
    if (!window.confirm(`Hapus catatan kunjungan ke-${visit.visitNumber} (${formatDateShort(visit.tanggal)})?`)) return;
    setRequestError('');
    setStatusMessage('');
    try {
      const { data } = await api.delete(`/patients/${patient._id}/kunjungan/${visit._id}`);
      const updatedPatient = data.data;
      if (editingVisitId === visit._id) {
        cancelEditVisit();
      }
      setStatusMessage('Catatan kunjungan berhasil dihapus.');
      onUpdated(updatedPatient);
    } catch (error) {
      setRequestError(error.response?.data?.message ?? error.message ?? 'Catatan kunjungan tidak dapat dihapus.');
    }
  };

  const todayMax = getTodayDateString();

  return (
    <section className="visit-panel" aria-labelledby="visit-panel-title">
      <div className="visit-panel-head">
        <div>
          <p className="eyebrow"><span className="eyebrow-mark" /> Catatan medis &amp; frekuensi kunjungan</p>
          <h3 id="visit-panel-title">Riwayat kunjungan · {patient.nama}</h3>
          <p className="visit-panel-sub">
            No. RM: <strong>{patient.noRekamMedis}</strong>
            {patient.assignedDoctor?.nama ? ` · Dokter utama: ${patient.assignedDoctor.nama}` : ''}
          </p>
        </div>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Tutup riwayat kunjungan">
          <X size={18} />
        </button>
      </div>

      <div className="visit-summary-strip" aria-label="Ringkasan jumlah kunjungan pasien">
        <div className="visit-stat-card is-highlight">
          <span className="visit-stat-icon"><Activity size={18} /></span>
          <div>
            <span className="visit-stat-label">Total kunjungan</span>
            <strong className="visit-stat-value">{totalVisits} kali berkunjung</strong>
          </div>
          <span className={`visit-tier-pill ${tier.tone}`}>{tier.label}</span>
        </div>
        <div className="visit-stat-card">
          <span className="visit-stat-icon"><Clock size={18} /></span>
          <div>
            <span className="visit-stat-label">Kunjungan terakhir</span>
            <strong className="visit-stat-value">
              {latestVisitDate ? formatDateShort(latestVisitDate) : 'Belum ada kunjungan'}
            </strong>
            {latestVisitDate && (
              <span className="visit-stat-hint">{formatRelativeDays(latestVisitDate)}</span>
            )}
          </div>
        </div>
        <div className="visit-stat-card">
          <span className="visit-stat-icon"><Stethoscope size={18} /></span>
          <div className="visit-stat-doctors">
            <span className="visit-stat-label">Dokter dikunjungi</span>
            {doctorFrequency.length > 0 ? (
              <div className="visit-doctor-chips">
                {doctorFrequency.map((doc) => (
                  <span className="visit-doctor-chip" key={doc.id}>
                    {doc.nama} <strong>{doc.count}×</strong>
                  </span>
                ))}
              </div>
            ) : (
              <strong className="visit-stat-value">—</strong>
            )}
          </div>
        </div>
      </div>

      <div className="visit-panel-grid">
        <div className="visit-records">
          <div className="visit-records-heading">
            <ClipboardList size={17} />
            <h4>Linimasa kunjungan</h4>
            <span>{totalVisits} kali</span>
          </div>

          {totalVisits > 0 && (
            <div className="visit-records-controls">
              <label className="visit-search" htmlFor="visit-history-search">
                <Search size={15} aria-hidden="true" />
                <span className="sr-only">Cari riwayat kunjungan</span>
                <input
                  id="visit-history-search"
                  type="search"
                  placeholder="Cari keluhan, diagnosis, dokter..."
                  value={visitQuery}
                  onChange={(e) => setVisitQuery(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="btn-quiet visit-sort-btn"
                onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
              >
                <ArrowUpDown size={14} />
                {sortOrder === 'newest' ? 'Terbaru' : 'Terlama'}
              </button>
            </div>
          )}

          {totalVisits === 0 ? (
            <p className="visit-empty">Belum ada kunjungan yang tercatat untuk pasien ini. Gunakan formulir di samping untuk mencatat kunjungan ke-1.</p>
          ) : orderedVisits.length === 0 ? (
            <p className="visit-empty">Tidak ada catatan kunjungan yang cocok dengan kata kunci &ldquo;{visitQuery}&rdquo;.</p>
          ) : (
            <ol className="visit-list">
              {orderedVisits.map((visit, index) => (
                <li
                  className={`visit-entry${editingVisitId === visit._id ? ' is-editing' : ''}`}
                  key={visit._id ?? `${visit.tanggal}-${index}`}
                >
                  <div className="visit-entry-top">
                    <div className="visit-entry-date">
                      <span className="visit-number-pill">Kunjungan ke-#{visit.visitNumber}</span>
                      <CalendarDays size={15} />
                      <time dateTime={visit.tanggal}>{formatDateLong(visit.tanggal)}</time>
                    </div>
                    <div className="visit-entry-actions">
                      {visit._id && (
                        <button
                          type="button"
                          className="icon-button icon-button-sm"
                          onClick={() => startEditVisit(visit)}
                          aria-label={`Ubah kunjungan ke-${visit.visitNumber}`}
                          title="Ubah catatan"
                        >
                          <Pencil size={14} />
                        </button>
                      )}
                      {user?.role === 'admin' && visit._id && (
                        <button
                          type="button"
                          className="icon-button icon-button-sm icon-button-danger"
                          onClick={() => deleteVisit(visit)}
                          aria-label={`Hapus kunjungan ke-${visit.visitNumber}`}
                          title="Hapus catatan"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p><strong>Keluhan:</strong> {visit.keluhan}</p>
                  {visit.diagnosa && <p><strong>Diagnosis:</strong> {visit.diagnosa}</p>}
                  <p className="visit-doctor">
                    <Stethoscope size={14} />
                    {visit.dokter?.nama
                      ? `${visit.dokter.nama} · ${visit.dokter.spesialis}`
                      : 'Dokter tidak tercatat'}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>

        <form className="visit-form" onSubmit={submit} noValidate>
          <div className="visit-form-heading">
            {editingVisitId ? <Pencil size={17} /> : <Plus size={17} />}
            <h4>{editingVisitId ? 'Ubah catatan kunjungan' : `Catat kunjungan ke-#${totalVisits + 1}`}</h4>
          </div>
          <div className={`patient-field${errors.dokter || doctorError ? ' has-error' : ''}`}>
            <label htmlFor="visit-doctor">Dokter pemeriksa</label>
            <select
              id="visit-doctor"
              name="dokter"
              value={values.dokter}
              onChange={update}
              disabled={loadingDoctors || Boolean(doctorError)}
              aria-invalid={Boolean(errors.dokter || doctorError)}
              aria-describedby={errors.dokter ? 'visit-doctor-error' : undefined}
            >
              <option value="">{loadingDoctors ? 'Memuat daftar dokter…' : 'Pilih dokter'}</option>
              {doctors.map((doctor) => (
                <option key={doctor._id} value={doctor._id}>{doctor.nama} · {doctor.spesialis}</option>
              ))}
            </select>
            {errors.dokter && <span className="field-error" id="visit-doctor-error">{errors.dokter}</span>}
            {doctorError && <span className="field-error" role="alert">{doctorError}</span>}
          </div>
          <div className={`patient-field${errors.tanggal ? ' has-error' : ''}`}>
            <label htmlFor="visit-date">Tanggal kunjungan</label>
            <input
              id="visit-date"
              type="date"
              name="tanggal"
              max={todayMax}
              value={values.tanggal}
              onChange={update}
              aria-invalid={Boolean(errors.tanggal)}
              aria-describedby={errors.tanggal ? 'visit-date-error' : undefined}
            />
            {errors.tanggal && <span className="field-error" id="visit-date-error">{errors.tanggal}</span>}
          </div>
          <div className={`patient-field${errors.keluhan ? ' has-error' : ''}`}>
            <label htmlFor="visit-complaint">Keluhan</label>
            <textarea
              id="visit-complaint"
              name="keluhan"
              rows="2"
              maxLength={500}
              placeholder="Contoh: Demam sejak 2 hari, batuk kering"
              value={values.keluhan}
              onChange={update}
              aria-invalid={Boolean(errors.keluhan)}
              aria-describedby={errors.keluhan ? 'visit-complaint-error' : undefined}
            />
            {errors.keluhan && <span className="field-error" id="visit-complaint-error">{errors.keluhan}</span>}
          </div>
          <div className="patient-field">
            <label htmlFor="visit-diagnosis">Diagnosis / Tindakan</label>
            <textarea
              id="visit-diagnosis"
              name="diagnosa"
              rows="2"
              maxLength={500}
              placeholder="Contoh: ISPA ringan, diberikan resep obat"
              value={values.diagnosa}
              onChange={update}
            />
          </div>
          {statusMessage && (
            <p className="form-success" role="status">
              <CheckCircle2 size={15} /> {statusMessage}
            </p>
          )}
          {requestError && <p className="form-alert" role="alert">{requestError}</p>}
          <div className="visit-form-actions">
            <button className="btn-small visit-submit" type="submit" disabled={saving || loadingDoctors || Boolean(doctorError)}>
              {editingVisitId ? <Save size={16} /> : <Plus size={16} />}
              {saving ? 'Menyimpan…' : editingVisitId ? 'Simpan perubahan' : 'Simpan kunjungan'}
            </button>
            {editingVisitId && (
              <button className="btn-quiet" type="button" onClick={cancelEditVisit} disabled={saving}>
                Batal ubah
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
