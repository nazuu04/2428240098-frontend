import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight, HeartPulse, KeyRound, LockKeyhole, Mail, MapPin, ShieldCheck, UserRound,
} from 'lucide-react';
import { useAuth } from '../context/auth';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emptyAddress = { kota: '', detail: '' };

function Field({ id, label, icon: Icon, error, ...inputProps }) {
  return (
    <div className={`auth-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="auth-input-wrap">
        <Icon size={18} aria-hidden="true" />
        <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...inputProps} />
      </div>
      {error && <span className="field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, signIn, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = location.state?.from?.pathname || '/data';
  const [values, setValues] = useState({
    nama: '',
    email: '',
    password: '',
    konfirmasiPassword: '',
    alamat: { ...emptyAddress },
  });
  const [errors, setErrors] = useState({});
  const [requestError, setRequestError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/data" replace />;

  const change = (event) => {
    const { name, value } = event.target;
    if (name.startsWith('alamat.')) {
      const key = name.slice('alamat.'.length);
      setValues((current) => ({ ...current, alamat: { ...current.alamat, [key]: value } }));
    } else {
      setValues((current) => ({ ...current, [name]: value }));
    }
    setErrors((current) => ({ ...current, [name]: '' }));
    setRequestError('');
  };

  const validate = () => {
    const next = {};
    if (isRegister && values.nama.trim().length < 2) next.nama = 'Nama minimal 2 karakter.';
    if (!emailPattern.test(values.email.trim())) next.email = 'Masukkan alamat email yang valid.';
    if (values.password.length < 8) next.password = 'Kata sandi minimal 8 karakter.';
    if (isRegister && values.password !== values.konfirmasiPassword) {
      next.konfirmasiPassword = 'Konfirmasi kata sandi belum sama.';
    }
    if (isRegister && values.alamat.kota.length > 100) next['alamat.kota'] = 'Nama kota maksimal 100 karakter.';
    if (isRegister && values.alamat.detail.length > 200) next['alamat.detail'] = 'Alamat maksimal 200 karakter.';
    return next;
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setRequestError('');
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      if (isRegister) {
        await register({
          nama: values.nama.trim(),
          email: values.email.trim(),
          password: values.password,
          alamat: values.alamat,
        });
      } else {
        await signIn({ email: values.email.trim(), password: values.password });
      }
      navigate(destination, { replace: true });
    } catch (error) {
      const message = error.code === 'ERR_NETWORK'
        ? 'Server API tidak dapat dijangkau. Pastikan backend berjalan di port 3000, lalu coba lagi.'
        : error.response?.data?.message ?? error.message ?? 'Permintaan tidak dapat diproses.';
      setRequestError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main id="main-content" className="page-main auth-main">
      <div className={`page-shell auth-layout${isRegister ? ' auth-layout-register' : ''}`}>
        <section className="auth-story" aria-label="Klinik Sehat">
          <div className="auth-story-top">
            <span className="auth-brand-mark"><HeartPulse size={22} /></span>
            <span>Klinik Sehat</span>
          </div>
          <div className="auth-story-copy">
            <p className="eyebrow"><span className="eyebrow-mark" /> Akses ruang kerja</p>
            <h1>{isRegister ? 'Satu akun untuk data klinik.' : 'Data klinik, tetap terlindungi.'}</h1>
            <p>
              {isRegister
                ? 'Buat akun untuk masuk dan mengelola informasi pasien dengan akses yang sesuai.'
                : 'Masuk untuk melihat, menambah, dan memperbarui data pasien.'}
            </p>
          </div>
          <div className="auth-security-card">
            <span className="security-icon"><ShieldCheck size={19} /></span>
            <div>
              <strong>Autentikasi aktif</strong>
              <span>Token dikirim bersama setiap permintaan data.</span>
            </div>
            <span className="security-pulse" aria-hidden="true" />
          </div>
          <div className="auth-story-orbit auth-orbit-one" aria-hidden="true" />
          <div className="auth-story-orbit auth-orbit-two" aria-hidden="true" />
        </section>

        <section className="auth-form-panel" aria-labelledby="auth-title">
          <div className="auth-form-heading">
            <span className="auth-step">{isRegister ? '01 / BUAT AKUN' : '01 / MASUK'}</span>
            <h2 id="auth-title">{isRegister ? 'Daftar akun' : 'Selamat datang kembali'}</h2>
            <p>{isRegister ? 'Isi data akun untuk melanjutkan.' : 'Gunakan email dan kata sandi akun Anda.'}</p>
          </div>

          <form className="auth-form" onSubmit={submit} noValidate>
            {isRegister && (
              <Field
                id="nama"
                name="nama"
                label="Nama lengkap"
                icon={UserRound}
                autoComplete="name"
                maxLength={100}
                value={values.nama}
                onChange={change}
                error={errors.nama}
              />
            )}
            <Field
              id="email"
              name="email"
              label="Alamat email"
              icon={Mail}
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={change}
              error={errors.email}
            />
            <Field
              id="password"
              name="password"
              label="Kata sandi"
              icon={LockKeyhole}
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={values.password}
              onChange={change}
              error={errors.password}
            />
            {isRegister && (
              <>
                <Field
                  id="konfirmasiPassword"
                  name="konfirmasiPassword"
                  label="Konfirmasi kata sandi"
                  icon={KeyRound}
                  type="password"
                  autoComplete="new-password"
                  value={values.konfirmasiPassword}
                  onChange={change}
                  error={errors.konfirmasiPassword}
                />
                <div className="auth-nested-fields">
                  <p className="nested-label"><MapPin size={15} /> Alamat (opsional)</p>
                  <Field
                    id="alamat-kota"
                    name="alamat.kota"
                    label="Kota"
                    icon={MapPin}
                    autoComplete="address-level2"
                    maxLength={100}
                    value={values.alamat.kota}
                    onChange={change}
                    error={errors['alamat.kota']}
                  />
                  <Field
                    id="alamat-detail"
                    name="alamat.detail"
                    label="Alamat detail"
                    icon={MapPin}
                    autoComplete="street-address"
                    maxLength={200}
                    value={values.alamat.detail}
                    onChange={change}
                    error={errors['alamat.detail']}
                  />
                </div>
              </>
            )}

            {requestError && <p className="form-alert" role="alert">{requestError}</p>}
            <button className="btn auth-submit" type="submit" disabled={submitting}>
              {submitting ? 'Memproses…' : isRegister ? 'Buat akun' : 'Masuk ke data'}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <p className="auth-switch">
              {isRegister ? 'Sudah punya akun?' : 'Belum memiliki akun?'}
              {' '}
              <Link to={isRegister ? '/login' : '/register'}>
                {isRegister ? 'Masuk' : 'Daftar'}
              </Link>
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
