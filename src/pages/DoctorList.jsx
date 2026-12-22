import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowRight, BadgePlus, CheckCircle2,
  Pencil, Plus, RefreshCw, Search, Stethoscope, Trash2, Users, X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/auth';

const currentYear = new Date().getFullYear();
const SPECIALTIES = [
  'Umum',
  'Anak',
  'Penyakit Dalam',
  'Bedah',
  'Kandungan dan Kebidanan',
  'Gigi',
  'Jantung dan Pembuluh Darah',
  'Saraf',
  'Mata',
  'THT',
  'Kulit dan Kelamin',
  'Orthopedi',
  'Kesehatan Jiwa',
  'Paru',
  'Radiologi',
  'Anestesi',
  'Urologi',
  'Gizi Klinik',
];

function DoctorForm({ doctor, saving, error, onCancel, onSave }) {
  const knownSpecialty = SPECIALTIES.includes(doctor?.spesialis);
  const [values, setValues] = useState(() => ({
    nama: doctor?.nama ?? '',
    spesialis: knownSpecialty ? doctor.spesialis : doctor?.spesialis ? 'Lainnya' : '',
    spesialisKustom: knownSpecialty ? '' : doctor?.spesialis ?? '',
  }));
  const [errors, setErrors] = useState({});

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    if (!values.nama.trim()) next.nama = 'Nama dokter wajib diisi.';
    const specialty = values.spesialis === 'Lainnya'
      ? values.spesialisKustom.trim()
      : values.spesialis.trim();
    if (!specialty) next.spesialis = 'Pilih atau masukkan spesialis dokter.';
    setErrors(next);
    if (Object.keys(next).length) return;
    onSave({ nama: values.nama.trim(), spesialis: specialty });
  };

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    const errorKey = name === 'spesialisKustom' ? 'spesialis' : name;
    setErrors((current) => ({ ...current, [errorKey]: '' }));
  };

  return (
    <form className="doctor-form" onSubmit={submit} noValidate>
      <div className="doctor-form-head">
        <div>
          <p className="eyebrow"><span className="eyebrow-mark" /> Koleksi dokter</p>
          <h2>{doctor ? 'Ubah data dokter' : 'Tambah dokter'}</h2>
        </div>
        <button className="icon-button" type="button" onClick={onCancel} aria-label="Tutup form dokter">
          <X size={18} />
        </button>
      </div>
      <div className="doctor-form-grid">
        <div className={`patient-field${errors.nama ? ' has-error' : ''}`}>
          <label htmlFor="doctor-name">Nama dokter</label>
          <input
            id="doctor-name"
            name="nama"
            autoComplete="name"
            maxLength={100}
            value={values.nama}
            onChange={update}
            aria-invalid={Boolean(errors.nama)}
            aria-describedby={errors.nama ? 'doctor-name-error' : undefined}
          />
          {errors.nama && <span className="field-error" id="doctor-name-error">{errors.nama}</span>}
        </div>
        <div className={`patient-field${errors.spesialis ? ' has-error' : ''}`}>
          <label htmlFor="doctor-speciality">Spesialis</label>
          <select
            id="doctor-speciality"
            name="spesialis"
            value={values.spesialis}
            onChange={update}
            aria-invalid={Boolean(errors.spesialis)}
            aria-describedby={errors.spesialis ? 'doctor-speciality-error' : undefined}
          >
            <option value="">Pilih spesialis</option>
            {SPECIALTIES.map((specialty) => (
              <option value={specialty} key={specialty}>{specialty}</option>
            ))}
            <option value="Lainnya">Lainnya</option>
          </select>
          {values.spesialis === 'Lainnya' && (
            <div className="patient-field">
              <label htmlFor="doctor-speciality-custom">Nama spesialis</label>
              <input
                id="doctor-speciality-custom"
                name="spesialisKustom"
                maxLength={100}
                value={values.spesialisKustom}
                onChange={update}
                aria-invalid={Boolean(errors.spesialis)}
              />
            </div>
          )}
          {errors.spesialis && <span className="field-error" id="doctor-speciality-error">{errors.spesialis}</span>}
        </div>
      </div>
      {error && <p className="form-alert" role="alert">{error}</p>}
      <div className="patient-form-actions">
        <button className="btn-small" type="submit" disabled={saving}>
          <BadgePlus size={16} /> {saving ? 'Menyimpan…' : doctor ? 'Simpan perubahan' : 'Simpan dokter'}
        </button>
        <button className="btn-quiet" type="button" onClick={onCancel} disabled={saving}>Batal</button>
      </div>
    </form>
  );
}

export default function DoctorList() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadDoctors = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/doctors', signal ? { signal } : undefined);
      const collection = data.data ?? data;
      if (!Array.isArray(collection)) throw new Error('Respons API tidak memuat koleksi dokter.');
      setDoctors(collection);
    } catch (loadError) {
      if (signal?.aborted) return;
      setError(loadError.response?.data?.message ?? loadError.message ?? 'Koleksi dokter tidak dapat dimuat.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/doctors', { signal: controller.signal })
      .then(({ data }) => {
        const collection = data.data ?? data;
        if (!Array.isArray(collection)) throw new Error('Respons API tidak memuat koleksi dokter.');
        setDoctors(collection);
        setError('');
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setError(loadError.response?.data?.message ?? loadError.message ?? 'Koleksi dokter tidak dapat dimuat.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const availableSpecialties = useMemo(() => {
    const unique = new Set(doctors.map((d) => d.spesialis).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'id'));
  }, [doctors]);

  const visibleDoctors = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = doctors.filter((doctor) => {
      if (specialtyFilter && doctor.spesialis !== specialtyFilter) return false;
      if (!term) return true;
      return `${doctor.nama} ${doctor.spesialis}`.toLowerCase().includes(term);
    });

    if (sortBy === 'visits') {
      return [...filtered].sort((a, b) => (b.jumlahKunjungan ?? 0) - (a.jumlahKunjungan ?? 0));
    }
    if (sortBy === 'patients') {
      return [...filtered].sort((a, b) => (b.jumlahPasien ?? 0) - (a.jumlahPasien ?? 0));
    }
    if (sortBy === 'name') {
      return [...filtered].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    }
    return filtered;
  }, [doctors, query, specialtyFilter, sortBy]);

  const saveDoctor = async (data) => {
    setSaving(true);
    setMutationError('');
    try {
      if (editing?._id) {
        await api.put(`/doctors/${editing._id}`, data);
        setToast(`Data dokter ${data.nama} berhasil diperbarui.`);
      } else {
        await api.post('/doctors', data);
        setToast(`Dokter ${data.nama} berhasil ditambahkan.`);
      }
      setEditing(null);
      setFormOpen(false);
      await loadDoctors();
    } catch (saveError) {
      setMutationError(saveError.response?.data?.message ?? saveError.message ?? 'Data dokter tidak dapat disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const deleteDoctor = async (doctor) => {
    if (!window.confirm(`Hapus dokter ${doctor.nama}?`)) return;
    setMutationError('');
    try {
      await api.delete(`/doctors/${doctor._id}`);
      setToast(`Dokter ${doctor.nama} telah dihapus.`);
      await loadDoctors();
    } catch (deleteError) {
      setMutationError(deleteError.response?.data?.message ?? deleteError.message ?? 'Dokter tidak dapat dihapus.');
    }
  };

  const openForm = (doctor = null) => {
    setEditing(doctor);
    setMutationError('');
    setFormOpen(true);
  };

  return (
    <main id="main-content" className="page-main data-main">
      <div className="page-shell data-page doctor-page">
        <div className="page-heading">
          <div>
            <p className="eyebrow">Ruang kerja klinik</p>
            <h1>Koleksi dokter</h1>
            <p className="page-lead">
              Kelola dokter pemeriksa beserta jumlah pasien dan kunjungan yang telah ditangani.
            </p>
          </div>
          <div className="data-heading-actions">
            <span className="endpoint-badge"><Stethoscope size={15} /> /doctors</span>
            <span className={`role-badge${user.role === 'admin' ? ' is-admin' : ''}`}>
              {user.role === 'admin' ? 'Admin' : 'Pengguna'}
            </span>
            <button type="button" className="btn-small" onClick={() => openForm()}>
              <Plus size={17} /> Tambah dokter
            </button>
          </div>
        </div>

        <section className="card doctor-card" aria-labelledby="doctor-list-title">
          <div className="card-head">
            <div>
              <h2 id="doctor-list-title"><Stethoscope size={20} /> Daftar dokter</h2>
              <p className="card-subtitle">Tambahkan dokter beserta spesialisnya; klik lihat pasien untuk menyaring data.</p>
            </div>
            <span className="meta" aria-live="polite">
              {loading ? 'Memuat data' : `${visibleDoctors.length} dari ${doctors.length} dokter`}
            </span>
          </div>

          <div className="toolbar toolbar-extended">
            <label className="search" htmlFor="doctor-search">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Cari dokter</span>
              <input
                id="doctor-search"
                type="search"
                placeholder="Cari nama atau spesialis"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="filter-group">
              <select
                aria-label="Filter spesialisasi dokter"
                className="filter-select"
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
              >
                <option value="">Semua spesialis</option>
                {availableSpecialties.map((spec) => (
                  <option key={spec} value={spec}>{spec}</option>
                ))}
              </select>
              <select
                aria-label="Urutkan dokter"
                className="filter-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="recent">Terbaru</option>
                <option value="visits">Kunjungan terbanyak</option>
                <option value="patients">Pasien terbanyak</option>
                <option value="name">Nama A–Z</option>
              </select>
            </div>
            <button type="button" className="btn-small" onClick={() => loadDoctors()} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'spin' : ''} /> Muat ulang
            </button>
          </div>

          {toast && (
            <p className="toast-banner" role="status">
              <CheckCircle2 size={16} /> {toast}
            </p>
          )}
          {formOpen && (!editing || user.role === 'admin') && (
            <DoctorForm
              key={editing?._id ?? 'new-doctor'}
              doctor={editing}
              saving={saving}
              error={mutationError}
              onCancel={() => {
                setFormOpen(false);
                setEditing(null);
                setMutationError('');
              }}
              onSave={saveDoctor}
            />
          )}
          {mutationError && !formOpen && <p className="form-alert" role="alert">{mutationError}</p>}
          {error && (
            <div className="state error" role="alert">
              <AlertTriangle size={28} />
              <strong>Koleksi dokter tidak dapat dimuat</strong>
              <span>{error}</span>
            </div>
          )}
          {loading && !error && <p className="state" role="status">Memuat daftar dokter…</p>}
          {!loading && !error && visibleDoctors.length === 0 && (
            <p className="state">
              <Users size={28} />
              <span>{query || specialtyFilter ? 'Tidak ada dokter yang cocok dengan filter.' : 'Belum ada dokter di koleksi.'}</span>
            </p>
          )}
          {!loading && !error && visibleDoctors.length > 0 && (
            <div className="doctor-grid">
              {visibleDoctors.map((doctor) => (
                <article className="doctor-card-item" key={doctor._id}>
                  <span className="doctor-avatar" aria-hidden="true"><Stethoscope size={21} /></span>
                  <div className="doctor-card-copy">
                    <h3>{doctor.nama}</h3>
                    <p>{doctor.spesialis}</p>
                    <div className="doctor-card-stats">
                      <span><Users size={13} /> {doctor.jumlahPasien ?? 0} pasien</span>
                      <span><Activity size={13} /> {doctor.jumlahKunjungan ?? 0} kunjungan</span>
                    </div>
                  </div>
                  <div className="doctor-card-actions">
                    <Link
                      to={`/data?dokter=${doctor._id}`}
                      className="doctor-filter-link"
                      title={`Lihat pasien yang ditangani ${doctor.nama}`}
                    >
                      Pasien <ArrowRight size={13} />
                    </Link>
                    {user.role === 'admin' && (
                      <>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Ubah data dokter ${doctor.nama}`}
                          onClick={() => openForm(doctor)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-button icon-button-danger"
                          aria-label={`Hapus dokter ${doctor.nama}`}
                          onClick={() => deleteDoctor(doctor)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="footer">
          <span>Klinik Sehat</span>
          <span>© {currentYear} · NPM 2428240098</span>
        </footer>
      </div>
    </main>
  );
}
