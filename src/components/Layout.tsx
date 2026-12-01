import React, { useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Bot,
  Calendar,
  Check,
  CreditCard,
  FileUp,
  Home,
  Layers,
  LogOut,
  Menu,
  MessageSquareHeart,
  Mic,
  Network,
  Palette,
  Settings,
  Share2,
  ShieldCheck,
  Trophy,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppRoute, ColorPaletteId, UserProfile } from '../types/index.ts';
import { DEFAULT_AVATAR } from '../lib/db.ts';
import { COLOR_PALETTES, getPaletteMeta } from '../lib/themes.ts';
import { soundFX } from '../lib/sound.ts';
import { BkuyLogo } from './BkuyLogo.tsx';

interface LayoutProps {
  user: UserProfile;
  route: AppRoute;
  palette: ColorPaletteId;
  unreadAdminCount: number;
  onNavigate: (r: AppRoute) => void;
  onSelectPalette: (p: ColorPaletteId) => void;
  onToggleSound: () => void;
  onVolumeChange: (v: number) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  landing: 'BKUY! Belajarkuy',
  login: 'Masuk',
  register: 'Daftar',
  onboarding: 'Panduan Pengguna Baru',
  dashboard: 'Beranda Belajar',
  'my-learning': 'Materi Saya',
  upload: 'Upload & Scan Soal',
  processing: 'Memproses Dokumen',
  'learning-detail': 'Ruang Materi',
  'ai-tutor': 'AI Study Assistant',
  'ai-voice': 'AI Voice Tutor',
  'quiz-setup': 'Smart Quiz & Challenge',
  'quiz-session': 'Sesi Latihan Soal',
  'quiz-result': 'Hasil & Analisis Kuis',
  'study-plan': 'Smart Learning Path',
  progress: 'Progres & Peringkat',
  flashcards: 'AI Flashcards',
  'mind-map': 'AI Mind Map',
  'study-room': 'Study Room Bersama',
  'student-card': 'Kartu Pelajar Digital',
  profile: 'Profil & Sertifikat',
  settings: 'Pengaturan Akun',
  'review-center': 'Review & Saran Center',
  'social-media': 'Media Sosial & Dukungan Admin',
  admin: 'Admin Dashboard',
};

export const AppLayout: React.FC<LayoutProps> = ({
  user,
  route,
  palette,
  unreadAdminCount,
  onNavigate,
  onSelectPalette,
  onToggleSound,
  onVolumeChange,
  onLogout,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showVolume, setShowVolume] = useState(false);
  const [showPalettes, setShowPalettes] = useState(false);

  const activeMeta = getPaletteMeta(palette);

  const navGroups = [
    {
      label: 'Utama',
      items: [
        { id: 'dashboard' as AppRoute, label: 'Beranda', icon: Home },
        { id: 'my-learning' as AppRoute, label: 'Materi Saya', icon: BookOpen },
        { id: 'upload' as AppRoute, label: 'Upload Dokumen', icon: FileUp },
      ],
    },
    {
      label: 'Asisten & Latihan',
      items: [
        { id: 'ai-tutor' as AppRoute, label: 'AI Tutor', icon: Bot },
        { id: 'ai-voice' as AppRoute, label: 'AI Voice', icon: Mic },
        { id: 'quiz-setup' as AppRoute, label: 'Smart Quiz', icon: Trophy },
        { id: 'flashcards' as AppRoute, label: 'Flashcards', icon: Layers },
        { id: 'mind-map' as AppRoute, label: 'Mind Map', icon: Network },
      ],
    },
    {
      label: 'Rencana & Sosial',
      items: [
        { id: 'study-plan' as AppRoute, label: 'Study Plan', icon: Calendar },
        { id: 'progress' as AppRoute, label: 'Progres & Rank', icon: Award },
        { id: 'study-room' as AppRoute, label: 'Study Room', icon: Users },
      ],
    },
    {
      label: 'Identitas & Dukungan',
      items: [
        { id: 'student-card' as AppRoute, label: 'Kartu Pelajar', icon: CreditCard },
        { id: 'profile' as AppRoute, label: 'Profil & Sertifikat', icon: UserIcon },
        { id: 'review-center' as AppRoute, label: 'Kritik & Saran', icon: MessageSquareHeart },
        { id: 'social-media' as AppRoute, label: 'Media Sosial Admin', icon: Share2 },
        { id: 'settings' as AppRoute, label: 'Pengaturan', icon: Settings },
      ],
    },
  ];

  const handleNav = (id: AppRoute) => {
    soundFX.click();
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between py-5 px-4">
      <div className="space-y-6 overflow-y-auto pr-1">
        <button
          onClick={() => handleNav('dashboard')}
          className="flex items-center px-2 text-left cursor-pointer group"
        >
          <BkuyLogo size="sm" showTagline />
        </button>

        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-3 text-[11px] font-semibold tracking-wider text-[var(--bk-muted)]">
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active =
                route === item.id ||
                (item.id === 'my-learning' && route === 'learning-detail') ||
                (item.id === 'upload' && route === 'processing') ||
                (item.id === 'quiz-setup' && (route === 'quiz-session' || route === 'quiz-result'));
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)] shadow-sm'
                      : 'text-[var(--bk-text)] hover:bg-[var(--bk-surface-alt)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}

        {user.role === 'admin' && (
          <div className="space-y-1 pt-2 border-t border-[var(--bk-border)]">
            <div className="px-3 text-[11px] font-semibold tracking-wider text-[var(--bk-accent-text)]">
              Administrasi
            </div>
            <button
              onClick={() => handleNav('admin')}
              className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                route === 'admin'
                  ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)] font-semibold'
                  : 'text-[var(--bk-accent-text)] hover:bg-[var(--bk-surface-alt)]'
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Admin Dashboard</span>
            </button>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-[var(--bk-border)] space-y-2">
        <button
          onClick={() => handleNav('onboarding')}
          className="w-full rounded-xl border border-[var(--bk-border)] px-3 py-2 text-xs font-medium text-[var(--bk-muted)] hover:bg-[var(--bk-surface-alt)] hover:text-[var(--bk-text)] transition-colors cursor-pointer text-left"
        >
          Panduan Aplikasi & AI Guide
        </button>
        <button
          onClick={() => {
            soundFX.click();
            onLogout();
          }}
          className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--bk-muted)] hover:bg-[var(--bk-surface-alt)] hover:text-[var(--bk-text)] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bk-bg)] text-[var(--bk-text)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[var(--bk-border)] bg-[var(--bk-sidebar)] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden flex"
          >
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-72 max-w-[85vw] bg-[var(--bk-sidebar)] h-full shadow-2xl border-r border-[var(--bk-border)]"
            >
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu"
                className="absolute right-3 top-4 p-2 rounded-lg text-[var(--bk-muted)] hover:bg-[var(--bk-surface-alt)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 border-b border-[var(--bk-border)] glass-panel px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-lg text-[var(--bk-muted)] hover:bg-[var(--bk-surface-alt)] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display font-semibold text-base sm:text-lg truncate">
              {ROUTE_TITLES[route]}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-3 text-xs text-[var(--bk-muted)] mr-1 tabular-nums font-medium">
              <span>Lv {user.level}</span>
              <span aria-hidden="true">·</span>
              <span>{user.xp} XP</span>
              <span aria-hidden="true">·</span>
              <span>{user.coins} Koin</span>
            </div>

            <button
              onClick={() => handleNav('dashboard')}
              aria-label="Pesan dari Admin"
              className="relative p-2 rounded-xl border border-[var(--bk-border)] text-[var(--bk-muted)] hover:bg-[var(--bk-surface-alt)] hover:text-[var(--bk-text)] transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadAdminCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--bk-accent)] text-[var(--bk-accent-fg)] text-[10px] font-mono font-bold flex items-center justify-center">
                  {unreadAdminCount}
                </span>
              )}
            </button>

            {/* 6-Palette Color Theme Picker */}
            <div className="relative">
              <button
                onClick={() => {
                  soundFX.click();
                  setShowPalettes((s) => !s);
                  setShowVolume(false);
                }}
                aria-label="Pilih warna halaman"
                title={`Tema: ${activeMeta.name}`}
                className="inline-flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-xl border border-[var(--bk-border)] text-[var(--bk-muted)] hover:bg-[var(--bk-surface-alt)] hover:text-[var(--bk-text)] transition-colors cursor-pointer text-xs font-medium"
              >
                <Palette className="h-4 w-4" />
                <span className="hidden xl:inline">{activeMeta.shortLabel}</span>
              </button>

              {showPalettes && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-sidebar)] p-3 shadow-2xl z-40 space-y-2">
                  <div className="text-[11px] font-semibold text-[var(--bk-muted)] px-1">
                    Pilih Warna Halaman (6 Tema)
                  </div>
                  <div className="space-y-1.5">
                    {COLOR_PALETTES.map((item) => {
                      const active = item.id === palette;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            soundFX.click();
                            onSelectPalette(item.id);
                            setShowPalettes(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)] font-semibold'
                              : 'hover:bg-[var(--bk-surface-alt)] text-[var(--bk-text)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="flex items-center shrink-0 rounded-md overflow-hidden border border-white/25">
                              {item.swatches.map((hex, i) => (
                                <span
                                  key={i}
                                  className="h-3.5 w-2.5"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </span>
                            <span className="truncate">{item.name}</span>
                          </div>
                          {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                onClick={() => {
                  setShowVolume((s) => !s);
                  setShowPalettes(false);
                }}
                aria-label="Pengaturan suara"
                className="p-2 rounded-xl border border-[var(--bk-border)] text-[var(--bk-muted)] hover:bg-[var(--bk-surface-alt)] hover:text-[var(--bk-text)] transition-colors cursor-pointer"
              >
                {user.settings.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {showVolume && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-sidebar)] p-3 shadow-xl z-40 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>Efek Suara</span>
                    <button
                      onClick={onToggleSound}
                      className="text-[var(--bk-accent-text)] hover:underline cursor-pointer"
                    >
                      {user.settings.soundEnabled ? 'Bisukan' : 'Aktifkan'}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={user.settings.soundVolume}
                    onChange={(e) => onVolumeChange(Number(e.target.value))}
                    className="w-full accent-[var(--bk-accent)]"
                  />
                </div>
              )}
            </div>

            <button
              onClick={() => handleNav('profile')}
              className="flex items-center gap-2 rounded-xl border border-[var(--bk-border)] pl-1.5 pr-3 py-1 hover:bg-[var(--bk-surface-alt)] transition-colors cursor-pointer"
            >
              <img
                src={user.photoUrl || DEFAULT_AVATAR}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-lg object-cover"
              />
              <span className="hidden md:inline text-xs font-medium max-w-[120px] truncate">
                {user.name}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 lg:pb-10 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Compact Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-[var(--bk-border)] glass-panel grid grid-cols-5 items-center px-1">
          {[
            { id: 'dashboard' as AppRoute, label: 'Beranda', icon: Home },
            { id: 'upload' as AppRoute, label: 'Upload', icon: FileUp },
            { id: 'ai-tutor' as AppRoute, label: 'Tutor', icon: Bot },
            { id: 'quiz-setup' as AppRoute, label: 'Kuis', icon: Trophy },
            { id: 'profile' as AppRoute, label: 'Profil', icon: UserIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium cursor-pointer ${
                  active ? 'text-[var(--bk-accent-text)] font-semibold' : 'text-[var(--bk-muted)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
