export function getTodayDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function formatDateShort(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateLong(value) {
  if (!value) return 'Tanggal tidak tersedia';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Tanggal tidak tersedia';
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatRelativeDays(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Hari ini';
  if (diffDays === 1) return 'Kemarin';
  if (diffDays < 7) return `${diffDays} hari lalu`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} minggu lalu`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} bulan lalu`;
  return `${Math.floor(diffDays / 365)} tahun lalu`;
}

export function calculateAgeLabel(birthDateValue) {
  if (!birthDateValue) return '—';
  const birth = new Date(birthDateValue);
  if (Number.isNaN(birth.getTime())) return '—';
  const today = new Date();
  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  if (today.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return '—';
  if (years === 0) return `${Math.max(months, 0)} bln`;
  return `${years} thn`;
}

export function getVisitTier(count) {
  if (count <= 0) {
    return {
      key: 'none',
      label: 'Belum pernah',
      shortLabel: '0 kali',
      tone: 'visit-tier-none',
    };
  }
  if (count === 1) {
    return {
      key: 'first',
      label: 'Kunjungan pertama',
      shortLabel: '1 kali',
      tone: 'visit-tier-first',
    };
  }
  if (count <= 2) {
    return {
      key: 'regular',
      label: 'Pasien berkala',
      shortLabel: `${count} kali`,
      tone: 'visit-tier-regular',
    };
  }
  return {
    key: 'frequent',
    label: 'Pasien rutin',
    shortLabel: `${count} kali`,
    tone: 'visit-tier-frequent',
  };
}

export function getLatestVisitDate(visits) {
  if (!Array.isArray(visits) || visits.length === 0) return null;
  let latest = null;
  for (const visit of visits) {
    if (!visit?.tanggal) continue;
    const dt = new Date(visit.tanggal);
    if (!Number.isNaN(dt.getTime()) && (!latest || dt > latest)) {
      latest = dt;
    }
  }
  return latest;
}

export function getDoctorFrequencyBreakdown(visits) {
  if (!Array.isArray(visits) || visits.length === 0) return [];
  const map = new Map();
  for (const visit of visits) {
    const doc = visit?.dokter;
    if (!doc) continue;
    const id = String(doc._id ?? doc);
    const prev = map.get(id) || {
      id,
      nama: doc.nama || 'Dokter',
      spesialis: doc.spesialis || '',
      count: 0,
    };
    prev.count += 1;
    map.set(id, prev);
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export function exportPatientsToCsv(rows, filename = 'data-pasien-klinik.csv') {
  const headers = [
    'No. Rekam Medis',
    'Nama Pasien',
    'Tanggal Lahir',
    'Umur',
    'Jenis Kelamin',
    'Dokter Pemeriksa',
    'Spesialis',
    'Jumlah Kunjungan (Kali)',
    'Status Kunjungan',
    'Kunjungan Terakhir',
    'Alamat',
  ];

  const escapeCell = (val) => {
    const text = String(val ?? '');
    if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => {
      const count = row.jumlahKunjungan ?? row.visits?.length ?? 0;
      const tier = getVisitTier(count);
      const lastVisit = getLatestVisitDate(row.visits);
      return [
        row.noRekamMedis ?? '',
        row.nama ?? '',
        formatDateShort(row.tanggalLahir),
        calculateAgeLabel(row.tanggalLahir),
        row.jenisKelamin === 'L' ? 'Laki-laki' : row.jenisKelamin === 'P' ? 'Perempuan' : '',
        row['dokter.nama'] || 'Belum ditentukan',
        row['dokter.spesialis'] || '',
        count,
        tier.label,
        lastVisit ? formatDateShort(lastVisit) : 'Belum ada',
        row.alamat ?? '',
      ].map(escapeCell).join(',');
    }),
  ];

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
