import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ArrowLeft, Eye, EyeOff, Info, Lock, Mail, Shield, User as UserIcon } from 'lucide-react';
import { auth, googleAuthProvider, ROOT_ADMIN_EMAIL } from '../lib/firebase.ts';
import type { AppRoute, EducationLevel } from '../types/index.ts';
import { soundFX } from '../lib/sound.ts';
import { BkuyLogo } from '../components/BkuyLogo.tsx';

interface AuthPageProps {
  mode: 'login' | 'register';
  onNavigate: (r: AppRoute) => void;
  onAuthSuccess: (overrides?: { name?: string; educationLevel?: EducationLevel }) => Promise<void>;
}

export const AuthPage: React.FC<AuthPageProps> = ({ mode, onNavigate, onAuthSuccess }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>('SMA/SMK');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConsoleGuide, setShowConsoleGuide] = useState(false);

  const handleGoogleSignIn = async () => {
    soundFX.click();
    setLoading(true);
    setError(null);
    setShowConsoleGuide(false);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      await onAuthSuccess(
        mode === 'register' && name.trim()
          ? { name: name.trim(), educationLevel }
          : { educationLevel }
      );
      soundFX.success();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.click();
    setLoading(true);
    setError(null);
    setShowConsoleGuide(false);

    try {
      if (mode === 'register') {
        if (!name.trim()) throw new Error('Nama lengkap wajib diisi.');
        if (password.length < 6) throw new Error('Password minimal 6 karakter.');
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await onAuthSuccess({ name: name.trim(), educationLevel });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        await onAuthSuccess();
      }
      soundFX.success();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setShowConsoleGuide(true);
        setError(
          'Provider Email/Password belum diaktifkan di Firebase Console proyek ini. Kamu tetap bisa langsung masuk memakai Google Sign-In di atas, atau aktifkan Email/Password terlebih dahulu.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Email atau kata sandi tidak sesuai.');
      } else if (code === 'auth/email-already-in-use') {
        setError('Email sudah terdaftar. Silakan masuk.');
      } else {
        setError(err instanceof Error ? err.message : 'Autentikasi gagal.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bk-bg)] text-[var(--bk-text)] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-2 text-sm text-[var(--bk-muted)] hover:text-[var(--bk-text)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </button>

        <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-7 sm:p-8 shadow-xl space-y-6">
          <div className="space-y-2">
            <BkuyLogo size="sm" />
            <h1 className="font-display text-2xl font-bold pt-1">
              {mode === 'login' ? 'Masuk ke Ruang Belajar' : 'Buat Akun Pelajar Baru'}
            </h1>
            <p className="text-sm text-[var(--bk-muted)]">
              {mode === 'login'
                ? 'Lanjutkan materi, kuis, achievement, dan kartu pelajar digitalmu.'
                : 'Otomatis mendapatkan NIP & Kartu Pelajar Digital Belajarkuy.'}
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-3 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-4 py-3 text-sm font-semibold hover:opacity-90 transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{loading ? 'Memproses...' : 'Lanjutkan dengan Google Sign-In'}</span>
          </button>

          <div className="relative flex items-center justify-center text-xs text-[var(--bk-muted)]">
            <span className="h-px w-full bg-[var(--bk-border)]" />
            <span className="px-3 bg-[var(--bk-surface)] whitespace-nowrap">atau email & kata sandi</span>
            <span className="h-px w-full bg-[var(--bk-border)]" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--bk-muted)]">
                    Nama Lengkap (untuk Kartu Pelajar)
                  </label>
                  <div className="relative">
                    <UserIcon className="h-4 w-4 text-[var(--bk-accent-text)] absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Louis Ndii"
                      className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--bk-accent)]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--bk-muted)]">
                    Jenjang Pendidikan
                  </label>
                  <select
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value as EducationLevel)}
                    className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--bk-accent)]"
                  >
                    <option value="SD">SD (Sekolah Dasar)</option>
                    <option value="SMP">SMP</option>
                    <option value="SMA/SMK">SMA / SMK</option>
                    <option value="Mahasiswa">Mahasiswa (Kuliah & Skripsi)</option>
                    <option value="Umum">Umum</option>
                  </select>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--bk-muted)]">Email</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[var(--bk-accent-text)] absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--bk-accent)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--bk-muted)]">Kata Sandi</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[var(--bk-accent-text)] absolute left-3.5 top-3.5" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--bk-accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-3 text-[var(--bk-muted)] cursor-pointer"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-tint)] p-3 text-xs text-[var(--bk-text)]">
                {error}
              </div>
            )}

            {showConsoleGuide && (
              <div className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-tint)] p-3.5 text-xs space-y-1.5">
                <div className="font-semibold flex items-center gap-1.5 text-[var(--bk-accent-text)]">
                  <Info className="h-4 w-4" />
                  Cara Mengaktifkan Email/Password di Firebase Console:
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[var(--bk-muted)]">
                  <li>Buka Firebase Console &gt; Authentication &gt; Sign-in method.</li>
                  <li>Pilih Email/Password, aktifkan toggle Enable, lalu klik Save.</li>
                  <li>Sementara itu, klik tombol Google Sign-In di atas untuk masuk instan.</li>
                </ol>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[var(--bk-accent)] py-3 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Daftar & Buat Kartu Pelajar'}
            </button>
          </form>

          <div className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] p-3 text-xs flex items-start gap-2.5">
            <Shield className="h-4 w-4 text-[var(--bk-accent-text)] shrink-0 mt-0.5" />
            <div className="text-[var(--bk-text)]">
              <span className="font-semibold">Akses Admin Utama:</span> Masuk dengan Google menggunakan akun{' '}
              <span className="font-mono">{ROOT_ADMIN_EMAIL}</span> untuk membuka Admin Dashboard & pengiriman pesan otomatis.
            </div>
          </div>

          <div className="text-center text-sm text-[var(--bk-muted)]">
            {mode === 'login' ? (
              <>
                Belum punya akun?{' '}
                <button
                  onClick={() => onNavigate('register')}
                  className="font-semibold text-[var(--bk-accent-text)] hover:underline cursor-pointer"
                >
                  Daftar Sekarang
                </button>
              </>
            ) : (
              <>
                Sudah punya akun?{' '}
                <button
                  onClick={() => onNavigate('login')}
                  className="font-semibold text-[var(--bk-accent-text)] hover:underline cursor-pointer"
                >
                  Masuk di sini
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
