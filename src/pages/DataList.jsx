import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, Award, BarChart3,
  CheckCircle2, ClipboardList, Database, Download, Eye, FilterX, Inbox,
  Pencil, Plus, RefreshCw, Search, Stethoscope, Trash2, Users,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/auth';
import PatientForm from '../components/PatientForm';
import VisitHistory from '../components/VisitHistory';
import PatientDetailModal from '../components/PatientDetailModal';
import {
  calculateAgeLabel,
  exportPatientsToCsv,
  formatDateShort,
  getLatestVisitDate,
  getVisitTier,
} from '../utils/patientHelpers';

const currentYear = new Date().getFullYear();

const TABLE_COLUMNS = [
  { key: 'nama', label: 'Nama pasien' },
  { key: 'noRekamMedis', label: 'No. rekam medis' },
  { key: 'tanggalLahir', label: 'Tanggal lahir' },
  { key: 'jenisKelamin', label: 'Jenis kelamin' },
  { key: 'dokter.nama', label: 'Dokter pemeriksa' },
  { key: 'jumlahKunjungan', label: 'Riwayat kunjungan' },
  { key: 'alamat', label: 'Alamat' },
];

function mapPatientRow(item) {
  const visits = Array.isArray(item.riwayatKunjungan) ? item.riwayatKunjungan : [];
  const jumlahKunjungan = Number.isFinite(item.jumlahKunjungan) ? item.jumlahKunjungan : visits.length;
  const lastVisit = item.kunjunganTerakhir ? new Date(item.kunjunganTerakhir) : getLatestVisitDate(visits);

  return {
    _id: item._id,
    noRekamMedis: item.noRekamMedis ?? '',
    nama: item.nama ?? '',
    tanggalLahir: item.tanggalLahir ?? '',
    jenisKelamin: item.jenisKelamin ?? '',
    alamat: item.alamat ?? '',
    'dokter.nama': item.dokter?.nama ?? '',
    'dokter.spesialis': item.dokter?.spesialis ?? '',
    dokterId: item.dokter?._id ?? '',
    assignedDoctor: item.dokter ?? null,
    visits,
    jumlahKunjungan,
    kunjunganTerakhir: lastVisit ? lastVisit.toISOString() : '',
  };
}

async function fetchPatients(signal, page = 1) {
  const { data } = await api.get(`/patients?page=${page}&limit=100`, signal ? { signal } : undefined);
  const result = data.data ?? data;
  if (!Array.isArray(result)) {
    throw new Error('Respons API tidak memuat daftar pasien.');
  }
  return {
    items: result.map(mapPatientRow),
    totalCount: Number.isFinite(data.total) ? data.total : result.length,
    totalPages: Number.isFinite(data.totalPages) ? Math.max(data.totalPages, 1) : 1,
  };
}

async function fetchStatsAndDoctors(signal) {
  try {
    const [statsRes, doctorsRes] = await Promise.all([
      api.get('/patients/stats', signal ? { signal } : undefined),
      api.get('/doctors', signal ? { signal } : undefined),
    ]);
    const docList = doctorsRes.data?.data ?? doctorsRes.data;
    return {
      stats: statsRes.data?.data ?? null,
      doctors: Array.isArray(docList) ? docList : null,
    };
  } catch {
    return { stats: null, doctors: null };
  }
}

export default function DataList() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [visitFilter, setVisitFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState(() => searchParams.get('dokter') || '');
  const [sort, setSort] = useState({ key: null, dir: 'asc' });

  const [formPatient, setFormPatient] = useState(null);
  const [historyPatient, setHistoryPatient] = useState(null);
  const [detailPatient, setDetailPatient] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mutationError, setMutationError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = useCallback((message) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadStatsAndDoctors = useCallback(async (signal) => {
    const { stats: nextStats, doctors: nextDoctors } = await fetchStatsAndDoctors(signal);
    if (signal?.aborted) return;
    if (nextStats) setStats(nextStats);
    if (nextDoctors) setDoctors(nextDoctors);
  }, []);

  const load = useCallback(async (signal, pageNumber = page) => {
    setLoading(true);
    setError('');

    try {
      const [result] = await Promise.all([
        fetchPatients(signal, pageNumber),
        loadStatsAndDoctors(signal),
      ]);
      if (signal?.aborted) return;
      setItems(result.items);
      setTotalCount(result.totalCount);
      setPage(pageNumber);
      setTotalPages(result.totalPages);
    } catch (loadError) {
      if (signal?.aborted) return;
      setError(loadError.response?.data?.message ?? loadError.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [page, loadStatsAndDoctors]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchPatients(controller.signal, 1),
      fetchStatsAndDoctors(controller.signal),
    ])
      .then(([result, meta]) => {
        if (controller.signal.aborted) return;
        setItems(result.items);
        setTotalCount(result.totalCount);
        setPage(1);
        setTotalPages(result.totalPages);
        if (meta.stats) setStats(meta.stats);
        if (meta.doctors) setDoctors(meta.doctors);
        setError('');
        setLoading(false);
      })
      .catch((loadError) => {
        if (controller.signal.aborted) return;
        setError(loadError.response?.data?.message ?? loadError.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const handleDoctorFilterChange = (value) => {
    setDoctorFilter(value);
    const next = new URLSearchParams(searchParams);
    if (value) next.set('dokter', value);
    else next.delete('dokter');
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setQuery('');
    setGenderFilter('');
    setVisitFilter('');
    handleDoctorFilterChange('');
  };

  const hasActiveFilter = Boolean(query.trim() || genderFilter || visitFilter || doctorFilter);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    let data = items.filter((row) => {
      if (genderFilter && row.jenisKelamin !== genderFilter) return false;
      if (doctorFilter && row.dokterId !== doctorFilter) return false;
      if (visitFilter === 'none' && row.jumlahKunjungan !== 0) return false;
      if (visitFilter === 'reguler' && (row.jumlahKunjungan < 1 || row.jumlahKunjungan > 2)) return false;
      if (visitFilter === 'sering' && row.jumlahKunjungan < 3) return false;
      if (!term) return true;
      const haystack = [
        row.nama,
        row.noRekamMedis,
        row['dokter.nama'],
        row['dokter.spesialis'],
        row.alamat,
        `${row.jumlahKunjungan} kali`,
      ].join(' ').toLowerCase();
      return haystack.includes(term);
    });

    if (sort.key) {
      data = [...data].sort((a, b) => {
        if (sort.key === 'jumlahKunjungan') {
          const diff = a.jumlahKunjungan - b.jumlahKunjungan;
          return sort.dir === 'asc' ? diff : -diff;
        }
        if (sort.key === 'tanggalLahir') {
          const tA = a.tanggalLahir ? new Date(a.tanggalLahir).getTime() : 0;
          const tB = b.tanggalLahir ? new Date(b.tanggalLahir).getTime() : 0;
          return sort.dir === 'asc' ? tA - tB : tB - tA;
        }
        const x = a[sort.key] ?? '';
        const y = b[sort.key] ?? '';
        const r = String(x).localeCompare(String(y), 'id', { numeric: true });
        return sort.dir === 'asc' ? r : -r;
      });
    }
    return data;
  }, [items, query, genderFilter, visitFilter, doctorFilter, sort]);

  let summaryLabel = `${rows.length} dari ${totalCount} pasien · hal. ${page}/${totalPages}`;
  if (loading) summaryLabel = 'Memuat data';
  else if (error) summaryLabel = 'Tidak terhubung';

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const initial = (row) => String(row.nama || '?').charAt(0).toUpperCase();

  const openNewForm = () => {
    setHistoryPatient(null);
    setDetailPatient(null);
    setFormPatient(null);
    setMutationError('');
    setShowForm(true);
  };

  const openEditForm = (patient) => {
    setHistoryPatient(null);
    setDetailPatient(null);
    setFormPatient(patient);
    setMutationError('');
    setShowForm(true);
  };

  const openHistory = (patient) => {
    setShowForm(false);
    setDetailPatient(null);
    setMutationError('');
    setHistoryPatient(patient);
  };

  const openHistoryById = (patientId) => {
    const found = items.find((item) => item._id === patientId);
    if (found) openHistory(found);
  };

  const updateHistory = (updatedPatient) => {
    const mapped = mapPatientRow(updatedPatient);
    setHistoryPatient(mapped);
    setItems((current) => current.map((item) => (item._id === mapped._id ? mapped : item)));
    loadStatsAndDoctors();
  };

  const savePatient = async (patientData) => {
    setSaving(true);
    setMutationError('');
    try {
      if (formPatient?._id) {
        await api.put(`/patients/${formPatient._id}`, patientData);
        showToast(`Data pasien ${patientData.nama} berhasil diperbarui.`);
      } else {
        await api.post('/patients', patientData);
        showToast(`Pasien baru ${patientData.nama} berhasil ditambahkan.`);
      }
      setShowForm(false);
      setFormPatient(null);
      await load(undefined, 1);
    } catch (saveError) {
      setMutationError(saveError.response?.data?.message ?? saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const deletePatient = async (patient) => {
    const confirmed = window.confirm(`Hapus data pasien ${patient.nama}?`);
    if (!confirmed) return;

    setMutationError('');
    try {
      await api.delete(`/patients/${patient._id}`);
      if (historyPatient?._id === patient._id) setHistoryPatient(null);
      showToast(`Data pasien ${patient.nama} telah dihapus.`);
      await load(undefined, 1);
    } catch (deleteError) {
      setMutationError(deleteError.response?.data?.message ?? deleteError.message);
    }
  };

  const handleExportCsv = () => {
    exportPatientsToCsv(rows);
    showToast(`Berhasil mengekspor ${rows.length} data pasien ke CSV.`);
  };

  const maxTopVisits = stats?.topPasien?.length
    ? Math.max(...stats.topPasien.map((p) => p.jumlahKunjungan), 1)
    : 1;

  return (
    <main id="main-content" className="page-main data-main">
      <div className="page-shell data-page">
        <div className="page-heading">
          <div>
            <p className="eyebrow"><span className="eyebrow-mark" /> Ruang kerja klinik</p>
            <h1>Daftar pasien &amp; kunjungan</h1>
            <p className="page-lead">
              Pantau frekuensi kunjungan, kelola rekam medis, dan saring data pasien langsung dari REST API.
            </p>
          </div>
          <div className="data-heading-actions">
            <span className="endpoint-badge"><Database size={15} /> /patients</span>
            <span className={`role-badge${user.role === 'admin' ? ' is-admin' : ''}`}>
              {user.role === 'admin' ? 'Admin' : 'Pengguna'}
            </span>
            <button type="button" className="btn-small" onClick={openNewForm}>
              <Plus size={17} /> Tambah pasien
            </button>
          </div>
        </div>

        {stats && (
          <section className="kpi-grid" aria-label="Statistik klinik">
            <article className="kpi-card">
              <div className="kpi-icon"><Users size={19} /></div>
              <div>
                <span className="kpi-label">Total pasien</span>
                <strong className="kpi-value">{stats.totalPasien}</strong>
                <span className="kpi-sub">
                  {stats.distribusiKelamin?.L ?? 0} L · {stats.distribusiKelamin?.P ?? 0} P
                </span>
              </div>
            </article>
            <article className="kpi-card kpi-accent">
              <div className="kpi-icon"><Activity size={19} /></div>
              <div>
                <span className="kpi-label">Total kunjungan</span>
                <strong className="kpi-value">{stats.totalKunjungan} kali</strong>
                <span className="kpi-sub">
                  {stats.pasienSudahBerkunjung} sudah berkunjung · {stats.pasienBelumBerkunjung} belum
                </span>
              </div>
            </article>
            <article className="kpi-card">
              <div className="kpi-icon"><BarChart3 size={19} /></div>
              <div>
                <span className="kpi-label">Rata-rata kunjungan</span>
                <strong className="kpi-value">{stats.rataRataKunjungan}×</strong>
                <span className="kpi-sub">per pasien terdaftar</span>
              </div>
            </article>
            <article className="kpi-card">
              <div className="kpi-icon"><Award size={19} /></div>
              <div>
                <span className="kpi-label">Kunjungan bulan ini</span>
                <strong className="kpi-value">{stats.kunjunganBulanIni} kali</strong>
                <span className="kpi-sub">{stats.pasienSeringBerkunjung} pasien rutin (3+×)</span>
              </div>
            </article>
          </section>
        )}

        {stats?.topPasien?.length > 0 && (
          <section className="leaderboard-card" aria-label="Pasien paling sering berkunjung">
            <div className="leaderboard-head">
              <div className="leaderboard-title">
                <Award size={18} />
                <div>
                  <h2>Pasien dengan kunjungan terbanyak</h2>
                  <p>Klik pasien untuk membuka rincian riwayat kunjungan dan mencatat pemeriksaan baru.</p>
                </div>
              </div>
              <button
                type="button"
                className="btn-quiet leaderboard-toggle"
                onClick={() => setShowLeaderboard((v) => !v)}
              >
                {showLeaderboard ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </div>

            {showLeaderboard && (
              <div className="leaderboard-grid">
                {stats.topPasien.map((top, idx) => {
                  const pct = Math.max(Math.round((top.jumlahKunjungan / maxTopVisits) * 100), 12);
                  return (
                    <button
                      type="button"
                      key={top._id}
                      className="leaderboard-item"
                      onClick={() => openHistoryById(top._id)}
                    >
                      <div className="leaderboard-item-top">
                        <span className="leaderboard-rank">#{idx + 1}</span>
                        <strong className="leaderboard-name">{top.nama}</strong>
                        <span className="leaderboard-count">{top.jumlahKunjungan} kali</span>
                      </div>
                      <div className="leaderboard-bar" aria-hidden="true">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                      <div className="leaderboard-meta">
                        <span>{top.noRekamMedis}</span>
                        <span>
                          {top.kunjunganTerakhir ? `Terakhir ${formatDateShort(top.kunjunganTerakhir)}` : '—'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <section className="card data-card" aria-labelledby="data-card-title">
          <div className="card-head">
            <div>
              <h2 id="data-card-title"><Users size={20} /> Data pasien</h2>
              <p className="card-subtitle">
                Klik jumlah kunjungan atau ikon catatan untuk melihat berapa kali pasien berkunjung beserta detailnya.
              </p>
            </div>
            <span className="meta" aria-live="polite">
              {summaryLabel}
            </span>
          </div>

          <div className="toolbar toolbar-extended">
            <label className="search" htmlFor="patient-search">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Cari data pasien</span>
              <input
                id="patient-search"
                type="search"
                placeholder="Cari nama, no. RM, dokter, atau alamat"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>

            <div className="filter-group">
              <select
                aria-label="Filter jenis kelamin"
                className="filter-select"
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
              >
                <option value="">Semua gender</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>

              <select
                aria-label="Filter frekuensi kunjungan"
                className="filter-select"
                value={visitFilter}
                onChange={(e) => setVisitFilter(e.target.value)}
              >
                <option value="">Semua kunjungan</option>
                <option value="none">Belum berkunjung (0×)</option>
                <option value="reguler">Berkala (1–2×)</option>
                <option value="sering">Pasien rutin (3+×)</option>
              </select>

              <select
                aria-label="Filter dokter pemeriksa"
                className="filter-select"
                value={doctorFilter}
                onChange={(e) => handleDoctorFilterChange(e.target.value)}
              >
                <option value="">Semua dokter</option>
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id}>{doc.nama}</option>
                ))}
              </select>

              {hasActiveFilter && (
                <button type="button" className="btn-quiet filter-reset" onClick={resetFilters}>
                  <FilterX size={15} /> Reset
                </button>
              )}
            </div>

            <div className="toolbar-actions">
              <button
                type="button"
                className="btn-quiet"
                onClick={handleExportCsv}
                disabled={loading || rows.length === 0}
                title="Unduh data tabel dalam format CSV"
              >
                <Download size={16} /> Ekspor CSV
              </button>
              <button type="button" className="btn-small" onClick={() => load(undefined, page)} disabled={loading}>
                <RefreshCw size={16} className={loading ? 'spin' : ''} />
                <span>Muat ulang</span>
              </button>
            </div>
          </div>

          {toast && (
            <p className="toast-banner" role="status">
              <CheckCircle2 size={16} /> {toast}
            </p>
          )}
          {mutationError && !showForm && <p className="form-alert mutation-alert" role="alert">{mutationError}</p>}
          {showForm && (
            <PatientForm
              key={formPatient?._id ?? 'new-patient'}
              patient={formPatient}
              onSave={savePatient}
              onCancel={() => {
                setShowForm(false);
                setMutationError('');
              }}
              saving={saving}
              requestError={mutationError}
            />
          )}
          {historyPatient && (
            <VisitHistory
              key={historyPatient._id}
              patient={historyPatient}
              onClose={() => setHistoryPatient(null)}
              onUpdated={updateHistory}
            />
          )}

          {!loading && !error && (
            <div className="table-caption">
              <span>Menampilkan {rows.length} pasien · klik nama untuk profil lengkap</span>
              <span><ArrowUpDown size={14} /> Pilih judul kolom untuk mengurutkan</span>
            </div>
          )}

          {loading && (
            <div className="state loading-state" role="status">
              <span className="sr-only">Memuat data pasien</span>
              <div className="skeleton-table" aria-hidden="true">
                <div className="skeleton-row skeleton-heading">
                  <span /><span /><span /><span />
                </div>
                {[0, 1, 2, 3].map((row) => (
                  <div className="skeleton-row" key={row}>
                    <span /><span /><span /><span />
                  </div>
                ))}
              </div>
            </div>
          )}
          {error && (
            <div className="state error" role="alert">
              <AlertTriangle size={28} />
              <strong>Data pasien tidak dapat dimuat</strong>
              <span>{error}</span>
            </div>
          )}
          {!loading && !error && rows.length === 0 && (
            <div className="state">
              <Inbox size={28} />
              <span>
                {hasActiveFilter
                  ? 'Tidak ada pasien yang cocok dengan pencarian atau filter aktif.'
                  : 'Belum ada data pasien.'}
              </span>
              {hasActiveFilter && (
                <button type="button" className="btn-quiet" onClick={resetFilters}>
                  <FilterX size={15} /> Hapus semua filter
                </button>
              )}
            </div>
          )}

          {!loading && !error && rows.length > 0 && (
            <div className="table-wrap">
              <table aria-label="Daftar data pasien">
                <thead>
                  <tr>
                    <th scope="col" className="number-column">No.</th>
                    {TABLE_COLUMNS.map((column) => {
                      const isSorted = sort.key === column.key;
                      let SortIcon = ArrowUpDown;
                      let ariaSort = 'none';
                      if (isSorted) {
                        SortIcon = sort.dir === 'asc' ? ArrowUp : ArrowDown;
                        ariaSort = sort.dir === 'asc' ? 'ascending' : 'descending';
                      }

                      return (
                        <th key={column.key} scope="col" aria-sort={ariaSort}>
                          <button
                            className="sort-button"
                            type="button"
                            onClick={() => toggleSort(column.key)}
                            aria-label={`Urutkan berdasarkan ${column.label}`}
                          >
                            <span>{column.label}</span>
                            <SortIcon size={isSorted ? 15 : 13} className={isSorted ? undefined : 'sort-hint'} />
                          </button>
                        </th>
                      );
                    })}
                    <th scope="col" className="actions-heading">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const tier = getVisitTier(row.jumlahKunjungan);
                    const genderClass = row.jenisKelamin === 'L'
                      ? 'gender-male'
                      : row.jenisKelamin === 'P' ? 'gender-female' : 'gender-unknown';

                    return (
                      <tr key={row._id ?? index}>
                        <td className="number-cell">{String((page - 1) * 100 + index + 1).padStart(2, '0')}</td>
                        <td>
                          <button
                            type="button"
                            className="name-cell-btn"
                            onClick={() => setDetailPatient(row)}
                            title="Lihat detail profil pasien"
                          >
                            <span className="avatar" aria-hidden="true">{initial(row)}</span>
                            <span className="name-cell-copy">
                              <strong>{row.nama || '—'}</strong>
                              <small>{calculateAgeLabel(row.tanggalLahir)}</small>
                            </span>
                          </button>
                        </td>
                        <td className="mono-cell">{row.noRekamMedis || '—'}</td>
                        <td>{formatDateShort(row.tanggalLahir)}</td>
                        <td>
                          <span className={`gender-badge ${genderClass}`}>
                            {row.jenisKelamin === 'L' ? 'Laki-laki' : row.jenisKelamin === 'P' ? 'Perempuan' : '—'}
                          </span>
                        </td>
                        <td>
                          {row['dokter.nama'] ? (
                            <span className="doctor-cell">
                              <strong>{row['dokter.nama']}</strong>
                              <small><Stethoscope size={12} /> {row['dokter.spesialis'] || 'Umum'}</small>
                            </span>
                          ) : (
                            <span className="muted-cell">Belum ditentukan</span>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="visit-count-btn"
                            onClick={() => openHistory(row)}
                            title={`Lihat & tambah riwayat kunjungan ${row.nama}`}
                          >
                            <span className={`visit-tier-pill ${tier.tone}`}>
                              {row.jumlahKunjungan} kali
                            </span>
                            <small className="visit-count-sub">
                              {row.kunjunganTerakhir
                                ? `Terakhir ${formatDateShort(row.kunjunganTerakhir)}`
                                : 'Belum pernah'}
                            </small>
                          </button>
                        </td>
                        <td className="address-cell">{row.alamat || '—'}</td>
                        <td className="row-actions">
                          <button
                            className="icon-button"
                            type="button"
                            onClick={() => setDetailPatient(row)}
                            aria-label={`Lihat profil ${row.nama ?? 'pasien'}`}
                            title="Profil pasien"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            className="icon-button"
                            type="button"
                            onClick={() => openHistory(row)}
                            aria-label={`Lihat riwayat kunjungan ${row.nama ?? 'pasien'}`}
                            title="Riwayat kunjungan"
                          >
                            <ClipboardList size={16} />
                          </button>
                          <button
                            className="icon-button"
                            type="button"
                            onClick={() => openEditForm(row)}
                            aria-label={`Ubah data ${row.nama ?? 'pasien'}`}
                            title="Ubah data"
                          >
                            <Pencil size={16} />
                          </button>
                          {user.role === 'admin' && (
                            <button
                              className="icon-button icon-button-danger"
                              type="button"
                              onClick={() => deletePatient(row)}
                              aria-label={`Hapus data ${row.nama ?? 'pasien'}`}
                              title="Hapus data"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && !error && totalPages > 1 && (
            <nav className="pagination" aria-label="Halaman daftar pasien">
              <button
                type="button"
                className="btn-quiet"
                onClick={() => load(undefined, page - 1)}
                disabled={page <= 1}
              >
                Sebelumnya
              </button>
              <span>Halaman {page} dari {totalPages}</span>
              <button
                type="button"
                className="btn-quiet"
                onClick={() => load(undefined, page + 1)}
                disabled={page >= totalPages}
              >
                Berikutnya
              </button>
            </nav>
          )}
        </section>

        <PatientDetailModal
          patient={detailPatient}
          onClose={() => setDetailPatient(null)}
          onOpenHistory={openHistory}
          onEdit={openEditForm}
        />

        <footer className="footer">
          <span>Klinik Sehat</span>
          <span>© {currentYear} · NPM 2428240098</span>
        </footer>
      </div>
    </main>
  );
}
