import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Headphones,
  Instagram,
  Layers,
  Mic,
  Palette,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AppRoute, ColorPaletteId } from '../types/index.ts';
import { COLOR_PALETTES, getPaletteMeta } from '../lib/themes.ts';
import { soundFX } from '../lib/sound.ts';
import { BkuyLogo } from '../components/BkuyLogo.tsx';

interface LandingProps {
  palette: ColorPaletteId;
  onSelectPalette: (p: ColorPaletteId) => void;
  onNavigate: (r: AppRoute) => void;
}

export const LandingPage: React.FC<LandingProps> = ({ palette, onSelectPalette, onNavigate }) => {
  const [showPaletteMenu, setShowPaletteMenu] = useState(false);
  const activeMeta = getPaletteMeta(palette);

  const go = (r: AppRoute) => {
    soundFX.click();
    onNavigate(r);
  };

  return (
    <div className="min-h-screen bg-[var(--bk-bg)] text-[var(--bk-text)]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[var(--bk-border)] glass-panel">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="shrink-0">
            <BkuyLogo size="sm" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--bk-muted)]">
            <a href="#fitur" className="hover:text-[var(--bk-text)] transition-colors whitespace-nowrap shrink-0">
              Fitur Utama
            </a>
            <a href="#alur" className="hover:text-[var(--bk-text)] transition-colors whitespace-nowrap shrink-0">
              Cara Kerja
            </a>
            <a href="#akurasi" className="hover:text-[var(--bk-text)] transition-colors whitespace-nowrap shrink-0">
              Akurasi AI
            </a>
            <a href="#medsos" className="hover:text-[var(--bk-text)] transition-colors whitespace-nowrap shrink-0">
              Instagram Admin
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => go('login')}
              className="rounded-xl bg-[var(--bk-accent)] px-5 py-2 text-sm font-medium text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Masuk Belajar
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="lg:col-span-6 flex flex-col justify-center space-y-6"
            >
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--bk-muted)]">
                <span>SD · SMP · SMA/SMK · Mahasiswa & Skripsi</span>
                <span aria-hidden="true">/</span>
                <span>Literasi, Numerasi & Pengetahuan Luas AI</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.3rem] font-bold leading-[1.1] tracking-tight text-balance">
                Pahami materi lebih dalam, bukan sekadar menghafal ringkasan.
              </h1>

              <p className="text-base sm:text-lg text-[var(--bk-muted)] leading-relaxed max-w-xl">
                Unggah PDF, DOCX, PPTX, Excel, atau foto catatanmu. Dari siswa SD hingga mahasiswa tingkat akhir yang sedang menyusun skripsi—Belajarkuy menghadirkan soal Literasi & Numerasi, AI Voice, 18+ Achievement, serta Sertifikat Pengabdian Penuh.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => go('register')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] px-6 py-3 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Mulai Gratis Sekarang</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => go('login')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface)] px-5 py-3 text-sm font-medium hover:bg-[var(--bk-surface-alt)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Masuk ke Akun
                </button>

                {/* 6-Palette Switcher on Hero */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.click();
                      setShowPaletteMenu((s) => !s);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface)] px-4 py-3 text-xs font-medium text-[var(--bk-text)] hover:bg-[var(--bk-surface-alt)] cursor-pointer whitespace-nowrap"
                  >
                    <Palette className="h-4 w-4 text-[var(--bk-accent-text)]" />
                    <span>Tema: {activeMeta.shortLabel}</span>
                  </button>

                  {showPaletteMenu && (
                    <div className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-64 rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-sidebar)] p-3 shadow-2xl z-40 space-y-1.5">
                      <div className="text-[11px] font-semibold text-[var(--bk-muted)] px-1 pb-1">
                        Pilih Warna Halaman (6 Tema)
                      </div>
                      {COLOR_PALETTES.map((item) => {
                        const isSelected = item.id === palette;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              soundFX.click();
                              onSelectPalette(item.id);
                              setShowPaletteMenu(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs text-left cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)] font-semibold'
                                : 'hover:bg-[var(--bk-surface-alt)] text-[var(--bk-text)]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="flex items-center shrink-0 rounded overflow-hidden border border-white/25">
                                {item.swatches.map((hex, i) => (
                                  <span key={i} className="h-3.5 w-2.5" style={{ backgroundColor: hex }} />
                                ))}
                              </span>
                              <span className="truncate">{item.name}</span>
                            </div>
                            {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[var(--bk-border)] bg-[var(--bk-sidebar)] min-h-[340px]"
            >
              <img
                src="/src/assets/images/hero_belajarkuy_study_1796132879319.jpg"
                alt="Ruang belajar digital modern BKUY! Belajarkuy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4 text-white">
                <div>
                  <div className="text-xs text-white/80 font-medium">Learn Smarter, Not Harder</div>
                  <div className="font-display text-lg font-semibold">
                    Ekosistem Belajar AI Personal & Terverifikasi
                  </div>
                </div>
                <div className="text-xs font-mono text-white/90 tabular-nums">
                  6 Tema Warna · Mode SD & Skripsi Mahasiswa
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4-Column Proof Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-b border-[var(--bk-border)] py-6">
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--bk-accent-text)]">18+ Lencana</div>
              <div className="text-xs text-[var(--bk-muted)] mt-1">Achievement Khusus Pelajar, Mahasiswa & Dedikasi</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--bk-text)]">Literasi & Numerasi</div>
              <div className="text-xs text-[var(--bk-muted)] mt-1">Soal Berbasis Wacana, Data & Pengetahuan Luas AI</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--bk-accent-text)]">SD – Skripsi</div>
              <div className="text-xs text-[var(--bk-muted)] mt-1">Bahasa Ramah Anak hingga Riset Mahasiswa</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--bk-text)]">1 Periode Penuh</div>
              <div className="text-xs text-[var(--bk-muted)] mt-1">Sertifikat Pengabdian Belajar & Juara #1</div>
            </div>
          </div>
        </section>

        {/* Core Capabilities Bento */}
        <section id="fitur" className="max-w-7xl mx-auto px-6 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-3xl font-bold tracking-tight">
              Satu ekosistem utuh dari materi dasar SD hingga riset skripsi mahasiswa.
            </h2>
            <p className="text-[var(--bk-muted)] mt-3">
              Dirancang agar pelajar memahami alur logika materi secara mendalam, terlatih menghadapi soal Literasi & Numerasi, dan termotivasi setiap hari.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] overflow-hidden flex flex-col justify-between">
              <div className="p-7 space-y-3">
                <div className="text-xs font-medium text-[var(--bk-accent-text)]">01. Smart Document Learning</div>
                <h3 className="font-display text-2xl font-semibold">
                  Bedah Bab, Istilah Sulit, Metodologi Skripsi & Referensi Asli
                </h3>
                <p className="text-sm text-[var(--bk-muted)] leading-relaxed">
                  Setiap dokumen dipecah menjadi struktur bab lengkap dengan referensi halaman, analisis metodologi penelitian untuk mahasiswa skripsian, serta penjelasan super sederhana untuk siswa SD.
                </p>
              </div>
              <img
                src="/src/assets/images/feature_smart_document_1796132880402.jpg"
                alt="Visualisasi analisis dokumen BKUY! Belajarkuy"
                referrerPolicy="no-referrer"
                className="w-full h-64 object-cover border-t border-[var(--bk-border)]"
              />
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] overflow-hidden flex flex-col justify-between">
              <div className="p-7 space-y-3">
                <div className="text-xs font-medium text-[var(--bk-accent-text)]">02. Audio, Visual & AI Voice Tutor</div>
                <h3 className="font-display text-2xl font-semibold">
                  Dengarkan Materi & Diskusi Suara Dua Arah
                </h3>
                <p className="text-sm text-[var(--bk-muted)] leading-relaxed">
                  Ubah catatan menjadi audio belajar natural ber-MP3 per bab, peta konsep interaktif, slide otomatis, atau berbicara langsung dengan AI Voice Tutor.
                </p>
              </div>
              <img
                src="/src/assets/images/feature_audio_visual_1796132880679.jpg"
                alt="Visualisasi audio dan mind map BKUY! Belajarkuy"
                referrerPolicy="no-referrer"
                className="w-full h-64 object-cover border-t border-[var(--bk-border)]"
              />
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 space-y-2.5">
              <Layers className="h-5 w-5 text-[var(--bk-accent-text)]" />
              <h3 className="font-display text-lg font-semibold">03. Smart Quiz, Literasi & Numerasi</h3>
              <p className="text-sm text-[var(--bk-muted)]">
                Custom Quiz dan Challenge dilengkapi fokus Literasi, Numerasi, serta Pengetahuan Luas AI dengan rubrik essay transparan.
              </p>
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 space-y-2.5">
              <Headphones className="h-5 w-5 text-[var(--bk-accent-text)]" />
              <h3 className="font-display text-lg font-semibold">04. Smart Learning Path & Motivasi</h3>
              <p className="text-sm text-[var(--bk-muted)]">
                Jadwal belajar harian, Spaced Repetition, kutipan penyemangat belajar, dan 18+ lencana prestasi pelajar & mahasiswa.
              </p>
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 space-y-2.5">
              <Mic className="h-5 w-5 text-[var(--bk-accent-text)]" />
              <h3 className="font-display text-lg font-semibold">05. Study Room & Scanner</h3>
              <p className="text-sm text-[var(--bk-muted)]">
                Ruang belajar kolaboratif yang dimoderasi BadwordsBlocker serta Smart Homework Scanner berbasis kamera.
              </p>
            </div>
          </div>
        </section>

        {/* How it works + Accuracy */}
        <section id="alur" className="border-t border-[var(--bk-border)] bg-[var(--bk-sidebar)]">
          <div className="max-w-7xl mx-auto px-6 py-16 grid lg:grid-cols-2 gap-12">
            <div className="space-y-6">
              <h2 className="font-display text-3xl font-bold tracking-tight">Alur Belajar Terstruktur</h2>
              <div className="space-y-5">
                {[
                  { num: '01.', title: 'Unggah Dokumen atau Foto Soal', desc: 'Seret file PDF, Word, PowerPoint, Excel, draf skripsi, atau foto buku catatan ke ruang unggah.' },
                  { num: '02.', title: 'Latih Literasi, Numerasi & Pengetahuan Luas', desc: 'Tersedia mode khusus SD hingga Mahasiswa Skripsian, lengkap dengan latihan Literasi, Numerasi, dan soal lintas bidang.' },
                  { num: '03.', title: 'Kumpulkan Achievement & Mengabdi Penuh', desc: 'Pelajar baru langsung mengoleksi 18+ Achievement. Setelah menuntaskan 1 periode penuh mengabdi, Sertifikat Pengabdian Resmi terbuka!' },
                ].map((step) => (
                  <div key={step.num} className="flex gap-4">
                    <span className="font-mono text-sm font-semibold text-[var(--bk-accent-text)] pt-0.5">{step.num}</span>
                    <div>
                      <h3 className="font-semibold text-base">{step.title}</h3>
                      <p className="text-sm text-[var(--bk-muted)] mt-1">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div id="akurasi" className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-7 space-y-4">
              <div className="flex items-center gap-2 text-[var(--bk-accent-text)] text-sm font-semibold">
                <ShieldCheck className="h-5 w-5" />
                <span>Standar Akurasi & Kejujuran AI</span>
              </div>
              <h3 className="font-display text-2xl font-semibold">
                Pengetahuan Luas dengan Verifikasi Sumber Terbuka
              </h3>
              <ul className="space-y-3 text-sm text-[var(--bk-muted)]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[var(--bk-accent-text)] shrink-0 mt-0.5" />
                  <span>AI memprioritaskan dokumen yang kamu unggah dan menandai jelas bila menjawab menggunakan Pengetahuan Luas AI di luar dokumen.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[var(--bk-accent-text)] shrink-0 mt-0.5" />
                  <span>Referensi halaman dan slide dipertahankan agar mudah diverifikasi ulang ke dokumen asli.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[var(--bk-accent-text)] shrink-0 mt-0.5" />
                  <span>Dilengkapi tombol laporkan ketidakakuratan AI dan sistem moderasi sopan BadwordsBlocker.</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Social Media & Instagram Admin Section */}
        <section id="medsos" className="border-t border-[var(--bk-border)] py-14 px-6">
          <div className="max-w-7xl mx-auto rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-7 sm:p-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--bk-accent-text)]">
                <Instagram className="h-4 w-4" />
                <span>Instagram Resmi Founder & Admin BKUY!</span>
              </div>
              <h3 className="font-display text-2xl font-bold">
                Ikuti Instagram @bukhrrhndi & Komunitas Belajarkuy
              </h3>
              <p className="text-sm text-[var(--bk-muted)]">
                Terhubung langsung dengan <strong className="text-[var(--bk-text)]">Louis as Ndii</strong> melalui Instagram{' '}
                <span className="font-mono font-semibold text-[var(--bk-accent-text)]">@bukhrrhndi</span> untuk info pembaruan fitur, motivasi belajar, serta pengumuman Juara #1 dan Sertifikat Pengabdian Penuh.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <a
                href="https://instagram.com/bukhrrhndi"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] transition-colors whitespace-nowrap"
              >
                <Instagram className="h-4 w-4" />
                <span>Follow IG @bukhrrhndi</span>
              </a>
              <button
                onClick={() => go('login')}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-5 py-2.5 text-sm font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <Share2 className="h-4 w-4" />
                <span>Buka Ruang Belajar</span>
              </button>
            </div>
          </div>
        </section>

        {/* Founder & Footer */}
        <footer id="tentang" className="border-t border-[var(--bk-border)] py-10 px-6">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <BkuyLogo size="sm" />
              <p className="text-sm text-[var(--bk-muted)]">
                Learn Smarter, Not Harder · Dibangun oleh Louis as Ndii · DKI Jakarta, Indonesia · Instagram @bukhrrhndi
              </p>
            </div>
            <div className="flex items-center gap-6 text-sm font-medium text-[var(--bk-muted)]">
              <a
                href="https://instagram.com/bukhrrhndi"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--bk-text)]"
              >
                IG @bukhrrhndi
              </a>
              <button onClick={() => go('login')} className="hover:text-[var(--bk-text)] cursor-pointer">
                Masuk
              </button>
              <button onClick={() => go('register')} className="hover:text-[var(--bk-text)] cursor-pointer">
                Daftar Pelajar
              </button>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
};
