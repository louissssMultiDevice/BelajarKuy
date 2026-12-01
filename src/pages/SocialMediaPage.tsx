import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  HeartHandshake,
  Instagram,
  MapPin,
  MessageSquareHeart,
  Share2,
  Sparkles,
  UserCheck,
  Youtube,
} from 'lucide-react';
import type { AppRoute } from '../types/index.ts';
import { BkuyLogo } from '../components/BkuyLogo.tsx';
import { soundFX } from '../lib/sound.ts';

interface SocialChannel {
  id: string;
  platform: string;
  handle: string;
  description: string;
  url: string;
  badge: string;
}

const SOCIAL_CHANNELS: SocialChannel[] = [
  {
    id: 'instagram',
    platform: 'Instagram Resmi Admin & Founder',
    handle: '@bukhrrhndi',
    description:
      'Kanal utama untuk terhubung dengan Louis as Ndii, info pembaruan fitur BKUY!, motivasi harian pelajar, dan pengumuman Juara #1.',
    url: 'https://instagram.com/bukhrrhndi',
    badge: 'Instagram Utama',
  },
  {
    id: 'youtube',
    platform: 'Kanal Edukasi & Tutorial Belajar',
    handle: 'Belajarkuy Official · @bukhrrhndi',
    description:
      'Panduan cara merangkum PDF, berlatih soal Literasi & Numerasi, serta strategi menyusun skripsi dengan AI Tutor.',
    url: 'https://instagram.com/bukhrrhndi',
    badge: 'Edukasi & Tips',
  },
  {
    id: 'community',
    platform: 'Komunitas Pelajar & Mahasiswa BKUY!',
    handle: 'BKUY! Study Community',
    description:
      'Ruang kolaborasi pelajar SD, SMP, SMA/SMK, hingga pejuang skripsi dari DKI Jakarta dan seluruh Indonesia.',
    url: 'https://instagram.com/bukhrrhndi',
    badge: 'Komunitas Belajar',
  },
];

export const SocialMediaPage: React.FC<{
  onNavigate: (r: AppRoute) => void;
}> = ({ onNavigate }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    soundFX.click();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Founder & Instagram Highlight Card */}
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <BkuyLogo size="md" showTagline />
            <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-tint)] px-3 py-1.5 text-xs font-medium text-[var(--bk-accent-text)]">
              <HeartHandshake className="h-4 w-4" />
              <span>Dukung & Terhubung Langsung dengan Kreator BKUY!</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Informasi Media Sosial & Instagram Admin
            </h2>
            <p className="text-sm text-[var(--bk-muted)] max-w-2xl leading-relaxed">
              Belajarkuy dibangun oleh <strong className="text-[var(--bk-text)]">Louis as Ndii</strong> untuk membantu
              pelajar jenjang SD, SMP, SMA/SMK, hingga mahasiswa tingkat akhir yang sedang menyusun skripsi agar
              belajar lebih cerdas, konsisten, dan penuh semangat.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="https://instagram.com/bukhrrhndi"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => soundFX.click()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] hover:bg-[var(--bk-accent-hover)] px-4 py-2.5 text-xs font-semibold text-[var(--bk-accent-fg)] transition-colors whitespace-nowrap"
              >
                <Instagram className="h-4 w-4" />
                <span>Follow Instagram @bukhrrhndi</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => handleCopy('ig-top', '@bukhrrhndi')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-3.5 py-2.5 text-xs font-medium text-[var(--bk-text)] hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                {copiedId === 'ig-top' ? <Check className="h-3.5 w-3.5 text-[var(--bk-accent-text)]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'ig-top' ? 'Handle Tersalin' : 'Salin @bukhrrhndi'}</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] p-5 space-y-2.5 shrink-0 min-w-[240px]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--bk-accent-text)]">
              <UserCheck className="h-4 w-4" />
              <span>Profil Owner & Admin</span>
            </div>
            <div className="font-display text-lg font-bold text-[var(--bk-text)]">Louis as Ndii</div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--bk-muted)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--bk-accent-text)]" />
              <span>DKI Jakarta, Indonesia</span>
            </div>
            <a
              href="https://instagram.com/bukhrrhndi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 pt-1 font-mono text-xs font-semibold text-[var(--bk-accent-text)] hover:underline"
            >
              <Instagram className="h-3.5 w-3.5" />
              <span>instagram.com/bukhrrhndi</span>
            </a>
          </div>
        </div>
      </div>

      {/* Social Media Cards */}
      <div className="grid md:grid-cols-3 gap-5">
        {SOCIAL_CHANNELS.map((ch) => (
          <div
            key={ch.id}
            className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="h-10 w-10 rounded-xl bg-[var(--bk-tint)] border border-[var(--bk-border)] flex items-center justify-center text-[var(--bk-accent-text)]">
                  {ch.id === 'instagram' ? (
                    <Instagram className="h-5 w-5" />
                  ) : ch.id === 'youtube' ? (
                    <Youtube className="h-5 w-5" />
                  ) : (
                    <Share2 className="h-5 w-5" />
                  )}
                </div>
                <span className="rounded-lg bg-[var(--bk-tint)] border border-[var(--bk-border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--bk-accent-text)]">
                  {ch.badge}
                </span>
              </div>

              <div>
                <h3 className="font-display font-bold text-base">{ch.platform}</h3>
                <div className="font-mono text-sm font-semibold text-[var(--bk-accent-text)] mt-0.5">
                  {ch.handle}
                </div>
              </div>

              <p className="text-xs text-[var(--bk-muted)] leading-relaxed">{ch.description}</p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <a
                href={ch.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => soundFX.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--bk-accent)] hover:bg-[var(--bk-accent-hover)] px-3.5 py-2.5 text-xs font-semibold text-[var(--bk-accent-fg)] transition-colors whitespace-nowrap"
              >
                <span>Kunjungi IG</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => handleCopy(ch.id, ch.handle)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-3 py-2.5 text-xs font-medium text-[var(--bk-text)] hover:opacity-90 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedId === ch.id ? <Check className="h-3.5 w-3.5 text-[var(--bk-accent-text)]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === ch.id ? 'Tersalin' : 'Salin'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Cara Mendukung & Apresiasi Admin */}
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--bk-accent-text)]">
            <Sparkles className="h-4 w-4" />
            <span>Dukung Perkembangan BKUY! Belajarkuy</span>
          </div>
          <h3 className="font-display text-xl font-bold">
            Punya Ide Fitur Baru atau Ingin Memberi Apresiasi untuk Admin?
          </h3>
          <p className="text-xs sm:text-sm text-[var(--bk-muted)]">
            Follow Instagram <span className="font-mono font-semibold text-[var(--bk-accent-text)]">@bukhrrhndi</span>{' '}
            atau kirimkan masukan, bug report, maupun dukungan langsung melalui Review Center agar Admin bisa membalasmu di aplikasi.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            onClick={() => {
              soundFX.click();
              onNavigate('review-center');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] hover:bg-[var(--bk-accent-hover)] px-4 py-2.5 text-xs font-semibold text-[var(--bk-accent-fg)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <MessageSquareHeart className="h-4 w-4" />
            Kirim Pesan di Review Center
          </button>
          <button
            onClick={() => {
              soundFX.click();
              onNavigate('progress');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-4 py-2.5 text-xs font-semibold text-[var(--bk-text)] hover:opacity-90 transition-colors cursor-pointer whitespace-nowrap"
          >
            Lihat Peringkat & Juara #1
          </button>
        </div>
      </div>
    </div>
  );
};
