import { Cpu, Music, Palette, Presentation, Sparkles, Wrench } from 'lucide-react';

export interface CategoryTheme {
  bannerBg: string;
  badgeBg: string;
  badgeText: string;
  Icon: typeof Music;
}

const CATEGORY_THEMES: Record<string, CategoryTheme> = {
  music: {
    bannerBg: 'bg-gradient-to-br from-violet-900 via-purple-800 to-fuchsia-800',
    badgeBg: 'bg-white/95',
    badgeText: 'text-violet-700',
    Icon: Music,
  },
  concert: {
    bannerBg: 'bg-gradient-to-br from-violet-900 via-purple-800 to-fuchsia-800',
    badgeBg: 'bg-white/95',
    badgeText: 'text-violet-700',
    Icon: Music,
  },
  technology: {
    bannerBg: 'bg-gradient-to-br from-indigo-950 via-violet-900 to-indigo-800',
    badgeBg: 'bg-white/95',
    badgeText: 'text-indigo-700',
    Icon: Cpu,
  },
  conference: {
    bannerBg: 'bg-gradient-to-br from-slate-900 via-indigo-900 to-violet-900',
    badgeBg: 'bg-white/95',
    badgeText: 'text-indigo-700',
    Icon: Presentation,
  },
  workshop: {
    bannerBg: 'bg-gradient-to-br from-emerald-900 via-teal-800 to-cyan-900',
    badgeBg: 'bg-white/95',
    badgeText: 'text-emerald-700',
    Icon: Wrench,
  },
  arts: {
    bannerBg: 'bg-gradient-to-br from-rose-900 via-fuchsia-900 to-purple-900',
    badgeBg: 'bg-white/95',
    badgeText: 'text-rose-700',
    Icon: Palette,
  },
};

const DEFAULT_THEME: CategoryTheme = {
  bannerBg: 'bg-gradient-to-br from-violet-900 via-indigo-900 to-slate-900',
  badgeBg: 'bg-white/95',
  badgeText: 'text-violet-700',
  Icon: Sparkles,
};

export function getCategoryTheme(category: string): CategoryTheme {
  return CATEGORY_THEMES[category.trim().toLowerCase()] ?? DEFAULT_THEME;
}
