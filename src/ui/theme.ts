import type { Freshness } from '@/domain/expiry';

export const C = {
  bg: '#FFF8EE',
  card: '#FFFFFF',
  ink: '#3D2C2E',
  inkSoft: '#7A6669',
  line: '#F0E2D2',
  peach: '#FFD8C2',
  peachDeep: '#F6A55B',
  mint: '#CDEBDD',
  lavender: '#E4D7F0',
  butter: '#FFF0B8',
  rose: '#FFD3DA',
  danger: '#E0606E',
};

export const F = {
  regular: 'Fredoka_400Regular',
  medium: 'Fredoka_500Medium',
  bold: 'Fredoka_600SemiBold',
};

export const R = { sm: 10, md: 16, lg: 24, pill: 999 };

export const FRESH_STYLE: Record<Freshness, { bg: string; fg: string; label: string }> = {
  fresh: { bg: C.mint, fg: '#2E6B52', label: 'Fresh' },
  soon: { bg: C.butter, fg: '#8A6A00', label: 'Use soon' },
  today: { bg: '#FFC9A8', fg: '#9A3B00', label: 'Today!' },
  expired: { bg: C.rose, fg: '#A12F44', label: 'Expired' },
  unknown: { bg: '#EFE9E4', fg: C.inkSoft, label: 'No date' },
};
