import type { ColorPaletteId } from '../types/index.ts';

export interface PaletteMeta {
  id: ColorPaletteId;
  name: string;
  shortLabel: string;
  description: string;
  isDark: boolean;
  swatches: [string, string, string];
  chartStroke: string;
  chartFill: string;
  tooltipBg: string;
  tooltipText: string;
  cardBgStart: string;
  cardBgMid: string;
  cardBgEnd: string;
  cardAccent: string;
  cardAccentSoft: string;
  cardText: string;
  cardMuted: string;
}

export const COLOR_PALETTES: PaletteMeta[] = [
  {
    id: 'dark-blue',
    name: 'Dark Blue & Blue',
    shortLabel: 'Dark Blue',
    description: 'Biru malam mendalam dengan aksen biru elektrik yang fokus dan tenang.',
    isDark: true,
    swatches: ['#050D1E', '#0A1936', '#2563EB'],
    chartStroke: '#3B82F6',
    chartFill: '#2563EB',
    tooltipBg: '#08152E',
    tooltipText: '#EFF6FF',
    cardBgStart: '#050D1E',
    cardBgMid: '#0B1E42',
    cardBgEnd: '#102A5C',
    cardAccent: '#60A5FA',
    cardAccentSoft: '#93C5FD',
    cardText: '#EFF6FF',
    cardMuted: '#BFDBFE',
  },
  {
    id: 'dark-red',
    name: 'Dark Red & Red',
    shortLabel: 'Dark Red',
    description: 'Merah marun gelap dengan aksen merah menyala penuh energi belajar.',
    isDark: true,
    swatches: ['#180509', '#2E0A12', '#DC2626'],
    chartStroke: '#EF4444',
    chartFill: '#DC2626',
    tooltipBg: '#26080F',
    tooltipText: '#FEF2F2',
    cardBgStart: '#180509',
    cardBgMid: '#310A13',
    cardBgEnd: '#4A0D1B',
    cardAccent: '#F87171',
    cardAccentSoft: '#FCA5A5',
    cardText: '#FEF2F2',
    cardMuted: '#FECACA',
  },
  {
    id: 'blue-white',
    name: 'Blue & White',
    shortLabel: 'Blue White',
    description: 'Putih bersih dipadukan biru cerah yang jernih, segar, dan mudah dibaca.',
    isDark: false,
    swatches: ['#FFFFFF', '#EFF6FF', '#1D4ED8'],
    chartStroke: '#1D4ED8',
    chartFill: '#3B82F6',
    tooltipBg: '#0F244D',
    tooltipText: '#FFFFFF',
    cardBgStart: '#0F2557',
    cardBgMid: '#1D4ED8',
    cardBgEnd: '#2563EB',
    cardAccent: '#DBEAFE',
    cardAccentSoft: '#BFDBFE',
    cardText: '#FFFFFF',
    cardMuted: '#E0F2FE',
  },
  {
    id: 'white-red',
    name: 'White & Red',
    shortLabel: 'White Red',
    description: 'Latar putih terang dengan aksen merah tegas untuk semangat tinggi.',
    isDark: false,
    swatches: ['#FFFFFF', '#FEF2F2', '#DC2626'],
    chartStroke: '#DC2626',
    chartFill: '#EF4444',
    tooltipBg: '#450A0A',
    tooltipText: '#FFFFFF',
    cardBgStart: '#450A0A',
    cardBgMid: '#991B1B',
    cardBgEnd: '#DC2626',
    cardAccent: '#FECACA',
    cardAccentSoft: '#FCA5A5',
    cardText: '#FFFFFF',
    cardMuted: '#FEE2E2',
  },
  {
    id: 'white-gray',
    name: 'White & Abu-abu',
    shortLabel: 'White Gray',
    description: 'Putih bersih dan abu-abu monokrom minimalis bebas distraksi.',
    isDark: false,
    swatches: ['#FFFFFF', '#F3F4F6', '#4B5563'],
    chartStroke: '#374151',
    chartFill: '#6B7280',
    tooltipBg: '#1F2937',
    tooltipText: '#FFFFFF',
    cardBgStart: '#1F2937',
    cardBgMid: '#374151',
    cardBgEnd: '#4B5563',
    cardAccent: '#E5E7EB',
    cardAccentSoft: '#D1D5DB',
    cardText: '#FFFFFF',
    cardMuted: '#F3F4F6',
  },
  {
    id: 'navy-white-gray',
    name: 'Biru Dongker, White & Abu-abu',
    shortLabel: 'Dongker Gray',
    description: 'Biru dongker elegan berpadu kartu putih & abu-abu bernuansa akademis.',
    isDark: true,
    swatches: ['#091734', '#E5E7EB', '#FFFFFF'],
    chartStroke: '#93C5FD',
    chartFill: '#CBD5E1',
    tooltipBg: '#091734',
    tooltipText: '#FFFFFF',
    cardBgStart: '#061026',
    cardBgMid: '#0D2149',
    cardBgEnd: '#1E293B',
    cardAccent: '#F8FAFC',
    cardAccentSoft: '#CBD5E1',
    cardText: '#FFFFFF',
    cardMuted: '#E2E8F0',
  },
];

export const PALETTE_MAP: Record<ColorPaletteId, PaletteMeta> = COLOR_PALETTES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ColorPaletteId, PaletteMeta>
);

export function getPaletteMeta(id?: string): PaletteMeta {
  if (id && id in PALETTE_MAP) {
    return PALETTE_MAP[id as ColorPaletteId];
  }
  return PALETTE_MAP['dark-blue'];
}

export function applyPaletteToDocument(paletteId: ColorPaletteId) {
  const meta = getPaletteMeta(paletteId);
  const root = document.documentElement;
  root.setAttribute('data-palette', meta.id);
  if (meta.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}
