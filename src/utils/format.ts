import type { RecentProfileEntry, RobloxProfileData } from '../types/roblox';

const RECENT_STORAGE_KEY = 'bloxbusca_recent_profiles_v1';
const MAX_RECENT_ITEMS = 6;

const fullNumberFormatter = new Intl.NumberFormat('pt-BR');
const compactNumberFormatter = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export function formatCount(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return fullNumberFormatter.format(value);
}

export function formatCompactCount(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (value < 10_000) return fullNumberFormatter.format(value);
  return compactNumberFormatter.format(value);
}

export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return dateFormatter.format(parsed);
}

export function formatAccountAge(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const created = new Date(isoDate);
  if (Number.isNaN(created.getTime())) return '';

  const now = new Date();
  let years = now.getFullYear() - created.getFullYear();
  let months = now.getMonth() - created.getMonth();

  if (now.getDate() < created.getDate()) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years > 0) {
    return years === 1 ? '1 ano de conta' : `${years} anos de conta`;
  }
  if (months > 0) {
    return months === 1 ? '1 mês de conta' : `${months} meses de conta`;
  }
  const diffDays = Math.max(0, Math.floor((now.getTime() - created.getTime()) / 86_400_000));
  if (diffDays <= 1) return 'Criada hoje';
  return `${diffDays} dias de conta`;
}

export function safeImageUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.endsWith('.rbxcdn.com') && !parsed.hostname.endsWith('.roblox.com')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function robloxProfileUrl(userId: number): string {
  const safeId = Math.max(1, Math.floor(userId));
  return `https://www.roblox.com/users/${safeId}/profile`;
}

export function robloxCatalogUrl(assetId: number): string {
  const safeId = Math.max(1, Math.floor(assetId));
  return `https://www.roblox.com/catalog/${safeId}`;
}

export function robloxGroupUrl(groupId: number): string {
  const safeId = Math.max(1, Math.floor(groupId));
  return `https://www.roblox.com/communities/${safeId}`;
}

export function robloxGameUrl(placeId: number): string {
  const safeId = Math.max(1, Math.floor(placeId));
  return `https://www.roblox.com/games/${safeId}`;
}

export function readRecentProfiles(): RecentProfileEntry[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentProfileEntry =>
          item &&
          typeof item.id === 'number' &&
          typeof item.name === 'string' &&
          typeof item.displayName === 'string' &&
          typeof item.viewedAt === 'string',
      )
      .slice(0, MAX_RECENT_ITEMS);
  } catch {
    return [];
  }
}

export function saveRecentProfile(profile: RobloxProfileData): RecentProfileEntry[] {
  const current = readRecentProfiles();
  const nextEntry: RecentProfileEntry = {
    id: profile.id,
    name: profile.name,
    displayName: profile.displayName,
    hasVerifiedBadge: profile.hasVerifiedBadge,
    headshotUrl: safeImageUrl(profile.avatar.headshotUrl),
    viewedAt: new Date().toISOString(),
  };
  const updated = [nextEntry, ...current.filter((item) => item.id !== profile.id)].slice(
    0,
    MAX_RECENT_ITEMS,
  );
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function clearRecentProfiles(): void {
  try {
    window.localStorage.removeItem(RECENT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const ASSET_TYPE_LABELS: Record<string, string> = {
  Hat: 'Chapéu',
  HairAccessory: 'Cabelo',
  FaceAccessory: 'Rosto',
  NeckAccessory: 'Pescoço',
  ShoulderAccessory: 'Ombro',
  FrontAccessory: 'Frente',
  BackAccessory: 'Costas',
  WaistAccessory: 'Cintura',
  Shirt: 'Camisa',
  Pants: 'Calça',
  TShirt: 'Camiseta',
  Face: 'Expressão',
  Head: 'Cabeça',
  Torso: 'Tronco',
  LeftArm: 'Braço esq.',
  RightArm: 'Braço dir.',
  LeftLeg: 'Perna esq.',
  RightLeg: 'Perna dir.',
  Gear: 'Equipamento',
  DynamicHead: 'Cabeça dinâmica',
  TShirtAccessory: 'Camiseta 3D',
  ShirtAccessory: 'Camisa 3D',
  PantsAccessory: 'Calça 3D',
  JacketAccessory: 'Jaqueta',
  SweaterAccessory: 'Suéter',
  ShortsAccessory: 'Bermuda',
  LeftShoeAccessory: 'Sapato esq.',
  RightShoeAccessory: 'Sapato dir.',
  DressSkirtAccessory: 'Vestido',
  EmoteAnimation: 'Animação',
};

export function translateAssetType(assetType: string): string {
  return ASSET_TYPE_LABELS[assetType] ?? assetType;
}
