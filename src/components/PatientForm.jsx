import { useEffect, useState } from 'react';
import { MapPin, Save, Stethoscope, X } from 'lucide-react';
import api from '../services/api';

const now = new Date();
const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

function splitAddress(address = '') {
  if (typeof address !== 'string' || !address.trim()) return { detail: '', kota: '' };
  const pieces = address.split(',').map((part) => part.trim());
  if (pieces.length === 1) return { detail: pieces[0], kota: '' };
  return { detail: pieces.slice(0, -1).join(', '), kota: pieces[pieces.length - 1] };
}

function initialValues(patient) {
  return {
    noRekamMedis: patient?.noRekamMedis ?? '',
    nama: patient?.nama ?? '',
    tanggalLahir: patient?.tanggalLahir ? String(patient.tanggalLahir).slice(0, 10) : '',
    jenisKelamin: patient?.jenisKelamin ?? '',
    dokter: patient?.dokterId ?? patient?.dokter?._id ?? '',
    alamat: splitAddress(patient?.alamat),
  };
}

function InputField({ id, label, error, ...props }) {
  return (
    <div className={`patient-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props} />
      {error && <span className="field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

export default function PatientForm({ patient, onSave, onCancel, saving, requestError }) {
  const [values, setValues] = useState(() => initialValues(patient));
  const [errors, setErrors] = useState({});
  const [doctors, setDoctors] = useState([]);
  const [doctorError, setDoctorError] = useState('');
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const isEditing = Boolean(patient?._id);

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
        if (controller.signal.aborted) return;
        setDoctorError(error.response?.data?.message ?? error.message ?? 'Daftar dokter tidak dapat dimuat.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDoctors(false);
      });
    return () => controller.abort();
  }, []);

  const change = (event) => {
    const { name, value } = event.target;
    if (name.startsWith('alamat.')) {
      const key = name.slice('alamat.'.length);
      setValues((current) => ({ ...current, alamat: { ...current.alamat, [key]: value } }));
    } else {
      setValues((current) => ({ ...current, [name]: value }));
    }
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    if (!values.noRekamMedis.trim()) next.noRekamMedis = 'Nomor rekam medis wajib diisi.';
    if (!values.nama.trim()) next.nama = 'Nama pasien wajib diisi.';
    if (!values.tanggalLahir) next.tanggalLahir = 'Tanggal lahir wajib diisi.';
    if (values.tanggalLahir && values.tanggalLahir > TODAY) {
      next.tanggalLahir = 'Tanggal lahir tidak boleh melebihi hari ini.';
    }
    if (!values.jenisKelamin) next.jenisKelamin = 'Pilih jenis kelamin pasien.';
    setErrors(next);
    if (Object.keys(next).length) return;

    onSave({
      noRekamMedis: values.noRekamMedis.trim(),
      nama: values.nama.trim(),
      tanggalLahir: values.tanggalLahir,
      jenisKelamin: values.jenisKelamin,
      dokter: values.dokter || null,
      alamat: [values.alamat.detail.trim(), values.alamat.kota.trim()].filter(Boolean).join(', '),
    });
  };

  return (
    <form className="patient-form" onSubmit={submit} noValidate>
      <div className="patient-form-heading">
        <div>
          <p className="eyebrow"><span className="eyebrow-mark" /> {isEditing ? 'Perbarui data' : 'Data baru'}</p>
          <h3>{isEditing ? 'Ubah data pasien' : 'Tambah pasien'}</h3>
        </div>
        <button className="icon-button" type="button" onClick={onCancel} aria-label="Tutup form pasien">
          <X size={19} />
        </button>
      </div>

      <div className="patient-form-grid">
        <InputField
          id="patient-medical-number"
          label="No. rekam medis"
          name="noRekamMedis"
          autoComplete="off"
          maxLength={40}
          value={values.noRekamMedis}
          onChange={change}
          error={errors.noRekamMedis}
        />
        <InputField
          id="patient-name"
          label="Nama pasien"
          name="nama"
          autoComplete="name"
          maxLength={100}
          value={values.nama}
          onChange={change}
          error={errors.nama}
        />
        <InputField
          id="patient-birth-date"
          label="Tanggal lahir"
          name="tanggalLahir"
          type="date"
          max={TODAY}
          value={values.tanggalLahir}
          onChange={change}
          error={errors.tanggalLahir}
        />
        <div className={`patient-field${errors.jenisKelamin ? ' has-error' : ''}`}>
          <label htmlFor="patient-gender">Jenis kelamin</label>
          <select
            id="patient-gender"
            name="jenisKelamin"
            value={values.jenisKelamin}
            onChange={change}
            aria-invalid={Boolean(errors.jenisKelamin)}
            aria-describedby={errors.jenisKelamin ? 'patient-gender-error' : undefined}
          >
            <option value="">Pilih jenis kelamin</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>
          {errors.jenisKelamin && <span className="field-error" id="patient-gender-error">{errors.jenisKelamin}</span>}
        </div>
      </div>

      <div className="patient-doctor-field">
        <label htmlFor="patient-doctor"><Stethoscope size={16} /> Dokter pemeriksa</label>
        <select
          id="patient-doctor"
          name="dokter"
          value={values.dokter}
          onChange={change}
          disabled={loadingDoctors || Boolean(doctorError)}
        >
          <option value="">{loadingDoctors ? 'Memuat daftar dokter…' : 'Belum ditentukan'}</option>
          {doctors.map((doctor) => (
            <option key={doctor._id} value={doctor._id}>
              {doctor.nama} · {doctor.spesialis}
            </option>
          ))}
        </select>
        {doctorError && <p className="field-error" role="alert">{doctorError}</p>}
        {!doctorError && doctors.length === 0 && !loadingDoctors && (
          <p className="patient-doctor-note">Belum ada dokter. Admin dapat menambahkannya di halaman Dokter.</p>
        )}
      </div>

      <div className="nested-address">
        <p><MapPin size={16} /> Alamat pasien <span>(opsional)</span></p>
        <div className="patient-form-grid">
          <InputField
            id="patient-address-detail"
            label="Jalan atau lingkungan"
            name="alamat.detail"
            autoComplete="street-address"
            maxLength={160}
            value={values.alamat.detail}
            onChange={change}
          />
          <InputField
            id="patient-address-city"
            label="Kota"
            name="alamat.kota"
            autoComplete="address-level2"
            maxLength={100}
            value={values.alamat.kota}
            onChange={change}
          />
        </div>
      </div>

      {requestError && <p className="form-alert" role="alert">{requestError}</p>}
      <div className="patient-form-actions">
        <button className="btn-small" type="submit" disabled={saving}>
          <Save size={16} /> {saving ? 'Menyimpan…' : isEditing ? 'Simpan perubahan' : 'Simpan pasien'}
        </button>
        <button className="btn-quiet" type="button" onClick={onCancel} disabled={saving}>Batal</button>
      </div>
    </form>
  );
}
