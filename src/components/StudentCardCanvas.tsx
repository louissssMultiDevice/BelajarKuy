import React, { useEffect, useRef, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { jsPDF } from 'jspdf';
import type { ColorPaletteId, UserProfile } from '../types/index.ts';
import { DEFAULT_AVATAR } from '../lib/db.ts';
import { getPaletteMeta } from '../lib/themes.ts';
import { soundFX } from '../lib/sound.ts';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const StudentCardCanvas: React.FC<{
  user: UserProfile;
  palette?: ColorPaletteId;
}> = ({ user, palette }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendered, setRendered] = useState(false);
  const meta = getPaletteMeta(palette || user.settings?.colorPalette);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1000;
    const H = 620;
    canvas.width = W;
    canvas.height = H;

    const renderCard = (avatarImg?: HTMLImageElement) => {
      ctx.clearRect(0, 0, W, H);

      drawRoundedRect(ctx, 0, 0, W, H, 36);
      ctx.clip();

      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, meta.cardBgStart);
      bgGrad.addColorStop(0.55, meta.cardBgMid);
      bgGrad.addColorStop(1, meta.cardBgEnd);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle atmospheric highlights using active palette accent
      const glowTop = ctx.createRadialGradient(180, 120, 20, 180, 120, 420);
      glowTop.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
      glowTop.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glowTop;
      ctx.fillRect(0, 0, W, H);

      const glowBot = ctx.createRadialGradient(840, 520, 20, 840, 520, 380);
      glowBot.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      glowBot.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glowBot;
      ctx.fillRect(0, 0, W, H);

      // Hairline geometric border
      ctx.strokeStyle = meta.cardAccentSoft;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 14, 14, W - 28, H - 28, 28);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Top Brand Logo mark + BKUY! wordmark
      const logoGrad = ctx.createLinearGradient(48, 44, 108, 100);
      logoGrad.addColorStop(0, meta.cardBgMid);
      logoGrad.addColorStop(1, meta.cardBgEnd);
      ctx.fillStyle = logoGrad;
      drawRoundedRect(ctx, 48, 44, 58, 58, 14);
      ctx.fill();
      ctx.strokeStyle = meta.cardAccent;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = meta.cardText;
      ctx.font = '800 16px Outfit, sans-serif';
      ctx.fillText('BKUY!', 53, 79);

      ctx.fillStyle = meta.cardText;
      ctx.font = '700 32px Outfit, sans-serif';
      ctx.fillText('BKUY! · Belajarkuy', 120, 72);

      ctx.fillStyle = meta.cardMuted;
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('DIGITAL STUDENT CARD · LEARN SMARTER, NOT HARDER', 120, 97);

      // Status Pill on top right
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      drawRoundedRect(ctx, W - 220, 48, 172, 42, 21);
      ctx.fill();
      ctx.strokeStyle = meta.cardAccent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = meta.cardText;
      ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(user.role === 'admin' ? 'ADMIN · ACTIVE' : `STUDENT · ${user.status.toUpperCase()}`, W - 200, 75);

      // Divider line
      ctx.strokeStyle = meta.cardAccentSoft;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(48, 126);
      ctx.lineTo(W - 48, 126);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Left column: Identity details
      ctx.fillStyle = meta.cardMuted;
      ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('NAMA LENGKAP', 48, 174);

      ctx.fillStyle = meta.cardText;
      ctx.font = '700 38px Outfit, sans-serif';
      const displayName = user.name.length > 26 ? user.name.slice(0, 25) + '…' : user.name;
      ctx.fillText(displayName, 48, 220);

      ctx.fillStyle = meta.cardMuted;
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Jenjang: ${user.educationLevel}  ·  Level ${user.level}`, 48, 256);

      // NIP Box
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      drawRoundedRect(ctx, 48, 286, 560, 78, 16);
      ctx.fill();
      ctx.strokeStyle = meta.cardAccent;
      ctx.stroke();

      ctx.fillStyle = meta.cardMuted;
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('NOMOR INDUK PELAJAR (NIP)', 68, 314);
      ctx.fillStyle = meta.cardText;
      ctx.font = '600 24px "JetBrains Mono", monospace';
      ctx.fillText(user.nip, 68, 346);

      // Student ID & Student Code row
      ctx.fillStyle = meta.cardMuted;
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('STUDENT ID', 48, 405);
      ctx.fillText('STUDENT CODE', 310, 405);

      ctx.fillStyle = meta.cardText;
      ctx.font = '600 24px "JetBrains Mono", monospace';
      ctx.fillText(user.studentId, 48, 438);
      ctx.fillStyle = meta.cardAccent;
      ctx.fillText(user.studentCode, 310, 438);

      // Footer disclaimer
      ctx.fillStyle = meta.cardMuted;
      ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Identitas keanggotaan internal ekosistem Belajarkuy · Bukan dokumen identitas resmi negara.', 48, 566);

      // Bottom-Right: Profile Photo + Digital Signature
      const photoX = W - 248;
      const photoY = 266;
      const photoSize = 188;

      ctx.save();
      drawRoundedRect(ctx, photoX, photoY, photoSize, photoSize, 22);
      ctx.clip();
      if (avatarImg) {
        ctx.drawImage(avatarImg, photoX, photoY, photoSize, photoSize);
      } else {
        ctx.fillStyle = meta.cardBgEnd;
        ctx.fillRect(photoX, photoY, photoSize, photoSize);
      }
      ctx.restore();

      ctx.strokeStyle = meta.cardAccentSoft;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, photoX, photoY, photoSize, photoSize, 22);
      ctx.stroke();

      // Digital Signature below profile photo
      ctx.fillStyle = meta.cardMuted;
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TANDA TANGAN DIGITAL', photoX + photoSize / 2, 482);

      ctx.fillStyle = meta.cardText;
      ctx.font = 'italic 600 26px Georgia, serif';
      const sigName = user.name.length > 18 ? user.name.slice(0, 17) + '…' : user.name;
      ctx.fillText(sigName, photoX + photoSize / 2, 520);

      ctx.strokeStyle = meta.cardAccent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(photoX + 18, 534);
      ctx.lineTo(photoX + photoSize - 18, 534);
      ctx.stroke();
      ctx.textAlign = 'left';

      setRendered(true);
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => renderCard(img);
    img.onerror = () => renderCard();
    img.src = user.photoUrl || DEFAULT_AVATAR;
  }, [user, meta]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    soundFX.success();
    const link = document.createElement('a');
    link.download = `BKUY-Card-${user.studentId}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const downloadPdf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    soundFX.success();
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [1000, 620] });
    pdf.addImage(imgData, 'PNG', 0, 0, 1000, 620);
    pdf.save(`BKUY-Card-${user.studentId}.pdf`);
  };

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--bk-border)] shadow-xl bg-[var(--bk-sidebar)]">
        <canvas
          ref={canvasRef}
          className="w-full h-auto block"
          aria-label="Kartu Pelajar Digital BKUY! Belajarkuy"
        />
        {!rendered && (
          <div className="absolute inset-0 flex items-center justify-center bg-[var(--bk-bg)]/85 text-sm text-[var(--bk-muted)]">
            Merender kartu pelajar...
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={downloadPng}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] px-4 py-2.5 text-sm font-medium text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          Unduh PNG
        </button>
        <button
          onClick={downloadPdf}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-4 py-2.5 text-sm font-medium text-[var(--bk-text)] hover:opacity-90 transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileText className="h-4 w-4" />
          Unduh PDF
        </button>
      </div>
    </div>
  );
};

export const CertificateCanvas: React.FC<{
  user: UserProfile;
  achievementTitle: string;
  criteria: string;
  isTopWinner?: boolean;
  palette?: ColorPaletteId;
}> = ({ user, achievementTitle, criteria, isTopWinner = false, palette }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const meta = getPaletteMeta(palette || user.settings?.colorPalette);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1120;
    const H = 760;
    canvas.width = W;
    canvas.height = H;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, meta.cardBgStart);
    bgGrad.addColorStop(0.5, meta.cardBgMid);
    bgGrad.addColorStop(1, meta.cardBgEnd);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle atmospheric radial center highlight
    const centerGlow = ctx.createRadialGradient(W / 2, H / 2 - 40, 20, W / 2, H / 2 - 40, 480);
    centerGlow.addColorStop(0, isTopWinner ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.11)');
    centerGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, W, H);

    // Ornate geometric frame matching active palette
    ctx.strokeStyle = meta.cardAccent;
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.strokeStyle = meta.cardAccentSoft;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    ctx.textAlign = 'center';
    ctx.fillStyle = meta.cardAccent;
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      isTopWinner
        ? 'BKUY! BELAJARKUY · TOP #1 LEADERBOARD CHAMPION CERTIFICATE'
        : 'BKUY! BELAJARKUY · CERTIFICATE OF DEDICATION & ACHIEVEMENT',
      W / 2,
      115
    );

    ctx.fillStyle = meta.cardText;
    ctx.font = '700 46px Outfit, sans-serif';
    ctx.fillText(
      isTopWinner ? 'Sertifikat Juara #1 Papan Peringkat' : 'Sertifikat Pengabdian Belajar Penuh',
      W / 2,
      184
    );

    ctx.fillStyle = meta.cardMuted;
    ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Diberikan secara resmi sebagai bentuk apresiasi kepada:', W / 2, 248);

    ctx.fillStyle = meta.cardText;
    ctx.font = '700 52px Outfit, sans-serif';
    ctx.fillText(user.name, W / 2, 326);

    ctx.fillStyle = meta.cardMuted;
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(`NIP: ${user.nip} · ID: ${user.studentId} · Jenjang: ${user.educationLevel}`, W / 2, 372);

    ctx.fillStyle = meta.cardText;
    ctx.font = '600 28px Outfit, sans-serif';
    ctx.fillText(`Penghargaan: ${achievementTitle}`, W / 2, 450);

    ctx.fillStyle = meta.cardMuted;
    ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Kriteria Terpenuhi: ${criteria}`, W / 2, 492);

    ctx.fillStyle = meta.cardAccent;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`Level ${user.level} · ${user.xp} XP · Rata-rata Nilai ${user.averageScore}`, W / 2, 536);

    // Signatures
    ctx.strokeStyle = meta.cardAccentSoft;
    ctx.beginPath();
    ctx.moveTo(220, 640);
    ctx.lineTo(440, 640);
    ctx.moveTo(680, 640);
    ctx.lineTo(900, 640);
    ctx.stroke();

    ctx.fillStyle = meta.cardText;
    ctx.font = 'italic 600 22px Georgia, serif';
    ctx.fillText('Louis as Ndii', 330, 625);
    ctx.fillText(new Date().toLocaleDateString('id-ID'), 790, 625);

    ctx.fillStyle = meta.cardMuted;
    ctx.font = '400 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Founder BKUY! Belajarkuy · DKI Jakarta', 330, 668);
    ctx.fillText('Tanggal Penerbitan', 790, 668);
  }, [user, achievementTitle, criteria, isTopWinner, meta]);

  const exportPdf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    soundFX.achievement();
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [1120, 760] });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 1120, 760);
    pdf.save(`BKUY-Sertifikat-${achievementTitle.replace(/\s+/g, '-')}.pdf`);
  };

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-sidebar)]">
        <canvas ref={canvasRef} className="w-full h-auto block" />
      </div>
      <button
        onClick={exportPdf}
        className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] px-4 py-2 text-sm font-medium text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] transition-colors cursor-pointer"
      >
        <Download className="h-4 w-4" />
        Unduh Sertifikat (PDF)
      </button>
    </div>
  );
};
