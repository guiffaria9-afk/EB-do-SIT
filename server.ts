import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  OAUTH_SESSION_COOKIE_BASE,
  OAUTH_STATE_COOKIE_BASE,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteOAuthSession,
  getOAuthSession,
  getRedirectUri,
  getRobloxClientId,
  getRobloxClientSecret,
  isAllowedRequestOrigin,
  isRobloxOAuthConfigured,
  renderOAuthCallbackHtml,
  saveOAuthSession,
  type RobloxAuthUser,
} from './server/oauthHelpers.ts';
import {
  checkLoginRateLimit,
  claimPanelCredential,
  clearLoginFailures,
  getPanelAuthMode,
  isPanelSetupRequired,
  isTrustedPanelOrigin,
  recordLoginFailure,
  verifyPanelCredential,
} from './server/panelAuth.ts';
import type {
  FeaturedCreator,
  RobloxAvatarAsset,
  RobloxExperience,
  RobloxGroup,
  RobloxProfileData,
  RobloxSearchSuggestion,
  TargetGroupMembership,
  TargetGroupRole,
} from './src/types/roblox.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_CACHE_ENTRIES = 250;
const TARGET_GROUP_ID = 395546669;
const MEMBERSHIP_PATH_PATTERN = new RegExp(`^groups/${TARGET_GROUP_ID}/memberships/[a-zA-Z0-9_-]+$`);

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();

  get(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    if (this.store.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key: string): void {
    this.store.delete(key);
  }
}

const searchCache = new TtlCache<RobloxSearchSuggestion[]>();
const profileCache = new TtlCache<RobloxProfileData>();
const featuredCache = new TtlCache<FeaturedCreator[]>();
const targetGroupRolesCache = new TtlCache<TargetGroupRole[]>();
const groupMembersCache = new TtlCache<RobloxSearchSuggestion[]>();
const usernameToIdCache = new TtlCache<number>();

const GROUP_OWNER_FALLBACK_IDS: number[] = [3633828826];

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;
const NUMERIC_ID_PATTERN = /^\d{1,15}$/;
const SEARCH_QUERY_PATTERN = /^[\p{L}\p{N}_.\-\s]{1,32}$/u;

function isSafeImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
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

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'BloxBusca/1.0',
        ...(init?.headers ?? {}),
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP_${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchJsonOrNull<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    return await fetchJson<T>(url, init);
  } catch {
    return null;
  }
}

interface ThumbnailItem {
  targetId: number;
  state: string;
  imageUrl?: string;
}

interface ThumbnailResponse {
  data?: ThumbnailItem[];
}

function mapThumbnails(res: ThumbnailResponse | null): Map<number, string> {
  const map = new Map<number, string>();
  if (!res?.data) return map;
  for (const item of res.data) {
    if (item.state === 'Completed') {
      const safe = isSafeImageUrl(item.imageUrl);
      if (safe) {
        map.set(item.targetId, safe);
      }
    }
  }
  return map;
}

async function fetchUserHeadshots(userIds: number[], size = '150x150'): Promise<Map<number, string>> {
  const cleanIds = userIds.filter((id) => Number.isInteger(id) && id > 0).slice(0, 50);
  if (cleanIds.length === 0) return new Map();
  const url = `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${cleanIds.join(',')}&size=${size}&format=Png&isCircular=false`;
  const data = await fetchJsonOrNull<ThumbnailResponse>(url);
  return mapThumbnails(data);
}

interface RobloxUserDetail {
  id: number;
  name: string;
  displayName: string;
  description?: string;
  created: string;
  isBanned?: boolean;
  hasVerifiedBadge?: boolean;
}

interface CountResponse {
  count?: number;
}

interface UsernameHistoryResponse {
  data?: Array<{ name?: string }>;
}

interface AvatarApiResponse {
  playerAvatarType?: string;
  scales?: {
    height: number;
    width: number;
    head: number;
    depth: number;
    proportion: number;
    bodyType: number;
  };
  assets?: Array<{
    id: number;
    name: string;
    assetType?: { name?: string };
  }>;
}

interface GroupsRolesResponse {
  data?: Array<{
    group?: {
      id: number;
      name: string;
      description?: string;
      memberCount?: number;
      owner?: { userId?: number } | null;
    };
    role?: {
      id?: number;
      name?: string;
      rank?: number;
    };
  }>;
}

interface GroupRolesApiResponse {
  groupId?: number;
  roles?: Array<{
    id: number;
    name: string;
    rank: number;
    memberCount?: number;
    isBase?: boolean;
  }>;
}

function getOpenCloudKey(): string {
  const raw = process.env.ROBLOX_OPEN_CLOUD_API_KEY?.trim() ?? '';
  return raw.replace(/^["']|["']$/g, '').trim();
}

function hasOpenCloudKey(): boolean {
  return Boolean(getOpenCloudKey());
}

function parseRoleIdFromPath(rolePath: string | undefined): number | null {
  if (!rolePath) return null;
  const match = new RegExp(`^groups/${TARGET_GROUP_ID}/roles/(\\d+)$`).exec(rolePath.trim());
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

interface CloudMembershipRecord {
  path: string;
  roleIds: number[];
}

async function fetchCloudMembership(
  userId: number,
  apiKey: string,
): Promise<{ ok: true; record: CloudMembershipRecord | null } | { ok: false; status: number; bodyText: string }> {
  const filterExpr = encodeURIComponent(`user == 'users/${userId}'`);
  const listUrl = `https://apis.roblox.com/cloud/v2/groups/${TARGET_GROUP_ID}/memberships?filter=${filterExpr}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(listUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'x-api-key': apiKey,
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      return { ok: false, status: res.status, bodyText };
    }
    const data = (await res.json()) as {
      groupMemberships?: Array<{
        path?: string;
        role?: string;
        roles?: string[];
      }>;
    };
    const first = data.groupMemberships?.[0];
    if (!first?.path || !MEMBERSHIP_PATH_PATTERN.test(first.path)) {
      return { ok: true, record: null };
    }
    const roleIdSet = new Set<number>();
    const primaryId = parseRoleIdFromPath(first.role);
    if (primaryId) roleIdSet.add(primaryId);
    if (Array.isArray(first.roles)) {
      for (const rPath of first.roles) {
        const id = parseRoleIdFromPath(rPath);
        if (id) roleIdSet.add(id);
      }
    }
    return {
      ok: true,
      record: {
        path: first.path,
        roleIds: Array.from(roleIdSet),
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTargetGroupRoles(): Promise<TargetGroupRole[]> {
  const cached = targetGroupRolesCache.get('roles');
  if (cached) return cached;

  const data = await fetchJsonOrNull<GroupRolesApiResponse>(
    `https://groups.roblox.com/v1/groups/${TARGET_GROUP_ID}/roles`,
  );
  if (!data?.roles) return [];

  const roles: TargetGroupRole[] = data.roles
    .filter((r) => typeof r.id === 'number' && typeof r.name === 'string' && r.rank > 0)
    .map((r) => ({
      id: r.id,
      name: r.name,
      rank: r.rank,
      memberCount: typeof r.memberCount === 'number' ? r.memberCount : 0,
      isBase: Boolean(r.isBase),
      assignable: r.rank > 0 && r.rank < 255 && !r.isBase,
    }))
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.name.localeCompare(b.name, 'pt-BR');
    });

  targetGroupRolesCache.set('roles', roles, 60_000);
  return roles;
}

function parseUserIdFromPath(userPath: string | undefined): number | null {
  if (!userPath) return null;
  const match = /^users\/(\d+)$/.exec(userPath.trim());
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

interface BatchUsersResponse {
  data?: Array<{
    id: number;
    name: string;
    displayName: string;
    hasVerifiedBadge?: boolean;
  }>;
}

async function fetchBatchUsersInfo(userIds: number[]): Promise<Map<number, { name: string; displayName: string; hasVerifiedBadge: boolean }>> {
  const result = new Map<number, { name: string; displayName: string; hasVerifiedBadge: boolean }>();
  const uniqueIds = Array.from(new Set(userIds.filter((id) => Number.isInteger(id) && id > 0)));
  for (let i = 0; i < uniqueIds.length; i += 100) {
    const chunk = uniqueIds.slice(i, i + 100);
    const batch = await fetchJsonOrNull<BatchUsersResponse>('https://users.roblox.com/v1/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userIds: chunk, excludeBannedUsers: false }),
    });
    for (const user of batch?.data ?? []) {
      result.set(user.id, {
        name: user.name,
        displayName: user.displayName || user.name,
        hasVerifiedBadge: Boolean(user.hasVerifiedBadge),
      });
    }
  }
  return result;
}

async function fetchAllTargetGroupMembers(): Promise<RobloxSearchSuggestion[]> {
  const cached = groupMembersCache.get('members');
  if (cached) return cached;

  const roles = await fetchTargetGroupRoles();
  const rolesById = new Map<number, TargetGroupRole>();
  for (const r of roles) rolesById.set(r.id, r);

  const memberRoleMap = new Map<number, { roleName: string; roleRank: number }>();
  const apiKey = getOpenCloudKey();

  if (apiKey) {
    let pageToken = '';
    for (let page = 0; page < 5; page += 1) {
      const url = new URL(`https://apis.roblox.com/cloud/v2/groups/${TARGET_GROUP_ID}/memberships`);
      url.searchParams.set('maxPageSize', '100');
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const res = await fetch(url.toString(), {
          method: 'GET',
          signal: controller.signal,
          headers: {
            'x-api-key': apiKey,
            Accept: 'application/json',
          },
        });
        if (!res.ok) break;
        const data = (await res.json()) as {
          groupMemberships?: Array<{
            user?: string;
            role?: string;
            roles?: string[];
          }>;
          nextPageToken?: string;
        };
        for (const item of data.groupMemberships ?? []) {
          const uid = parseUserIdFromPath(item.user);
          if (!uid) continue;
          const assignedIds = new Set<number>();
          const primaryId = parseRoleIdFromPath(item.role);
          if (primaryId) assignedIds.add(primaryId);
          for (const rp of item.roles ?? []) {
            const rid = parseRoleIdFromPath(rp);
            if (rid) assignedIds.add(rid);
          }
          let bestRole: TargetGroupRole | null = null;
          for (const rid of assignedIds) {
            const meta = rolesById.get(rid);
            if (!meta) continue;
            if (!bestRole || meta.rank > bestRole.rank || (bestRole.isBase && !meta.isBase)) {
              bestRole = meta;
            }
          }
          memberRoleMap.set(uid, {
            roleName: bestRole?.name ?? 'Membro',
            roleRank: bestRole?.rank ?? 1,
          });
        }
        if (!data.nextPageToken) break;
        pageToken = data.nextPageToken;
      } catch {
        break;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  // Fallback when Open Cloud key isn't present in local preview: inspect known group accounts
  if (memberRoleMap.size === 0) {
    const groupDetail = await fetchJsonOrNull<{ owner?: { userId?: number } }>(
      `https://groups.roblox.com/v1/groups/${TARGET_GROUP_ID}`,
    );
    const seedIds = new Set<number>(GROUP_OWNER_FALLBACK_IDS);
    if (groupDetail?.owner?.userId) seedIds.add(groupDetail.owner.userId);
    const checks = await Promise.all(
      Array.from(seedIds).map(async (uid) => {
        const gRes = await fetchJsonOrNull<GroupsRolesResponse>(
          `https://groups.roblox.com/v1/users/${uid}/groups/roles`,
        );
        const entry = gRes?.data?.find((e) => e.group?.id === TARGET_GROUP_ID);
        return entry ? { uid, roleName: entry.role?.name ?? 'Membro', roleRank: entry.role?.rank ?? 1 } : null;
      }),
    );
    for (const row of checks) {
      if (row) {
        memberRoleMap.set(row.uid, { roleName: row.roleName, roleRank: row.roleRank });
      }
    }
  }

  const memberIds = Array.from(memberRoleMap.keys());
  if (memberIds.length === 0) return [];

  const [usersInfo, headshots] = await Promise.all([
    fetchBatchUsersInfo(memberIds),
    fetchUserHeadshots(memberIds.slice(0, 100), '150x150'),
  ]);

  const members: RobloxSearchSuggestion[] = memberIds
    .map((id) => {
      const info = usersInfo.get(id);
      if (!info) return null;
      const roleInfo = memberRoleMap.get(id);
      usernameToIdCache.set(info.name.toLowerCase(), id, 5 * 60_000);
      return {
        id,
        name: info.name,
        displayName: info.displayName,
        hasVerifiedBadge: info.hasVerifiedBadge,
        headshotUrl: headshots.get(id) ?? null,
        previousUsernames: [],
        roleName: roleInfo?.roleName ?? 'Membro',
        roleRank: roleInfo?.roleRank ?? 1,
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null)
    .sort((a, b) => {
      if ((b.roleRank ?? 0) !== (a.roleRank ?? 0)) {
        return (b.roleRank ?? 0) - (a.roleRank ?? 0);
      }
      return a.name.localeCompare(b.name, 'pt-BR');
    });

  groupMembersCache.set('members', members, 90_000);
  return members;
}

async function resolveExactMemberSuggestion(rawQuery: string): Promise<RobloxSearchSuggestion | null> {
  const cleaned = rawQuery.trim().replace(/^@+/, '');
  let uid: number | null = null;

  if (NUMERIC_ID_PATTERN.test(cleaned)) {
    const parsed = Number(cleaned);
    uid = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  } else if (USERNAME_PATTERN.test(cleaned)) {
    uid = usernameToIdCache.get(cleaned.toLowerCase());
    if (!uid) {
      const exact = await fetchJsonOrNull<{ data?: Array<{ id?: number }> }>(
        'https://users.roblox.com/v1/usernames/users',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usernames: [cleaned], excludeBannedUsers: false }),
        },
      );
      const foundId = exact?.data?.[0]?.id;
      if (typeof foundId === 'number' && foundId > 0) {
        uid = foundId;
        usernameToIdCache.set(cleaned.toLowerCase(), uid, 5 * 60_000);
      }
    }
  }

  if (!uid) return null;

  const groupsRes = await fetchJsonOrNull<GroupsRolesResponse>(
    `https://groups.roblox.com/v1/users/${uid}/groups/roles`,
  );
  const membership = groupsRes?.data?.find((e) => e.group?.id === TARGET_GROUP_ID);
  if (!membership?.group) return null;

  const [usersInfo, headshots] = await Promise.all([
    fetchBatchUsersInfo([uid]),
    fetchUserHeadshots([uid], '150x150'),
  ]);
  const info = usersInfo.get(uid);
  if (!info) return null;

  return {
    id: uid,
    name: info.name,
    displayName: info.displayName,
    hasVerifiedBadge: info.hasVerifiedBadge,
    headshotUrl: headshots.get(uid) ?? null,
    previousUsernames: [],
    roleName: membership.role?.name ?? 'Membro',
    roleRank: membership.role?.rank ?? 1,
  };
}

interface UserGamesResponse {
  data?: Array<{
    id: number;
    name: string;
    description?: string;
    rootPlace?: { id?: number } | null;
    created?: string;
    updated?: string;
    placeVisits?: number;
  }>;
}

interface GameStatsResponse {
  data?: Array<{
    id: number;
    rootPlaceId?: number;
    name?: string;
    description?: string;
    playing?: number;
    visits?: number;
    favoritedCount?: number;
    maxPlayers?: number;
    created?: string;
    updated?: string;
  }>;
}

async function resolveUserId(rawQuery: string): Promise<number | null> {
  const cleaned = rawQuery.trim().replace(/^@+/, '');
  if (!cleaned) return null;

  if (NUMERIC_ID_PATTERN.test(cleaned)) {
    const numId = Number(cleaned);
    return Number.isSafeInteger(numId) && numId > 0 ? numId : null;
  }

  const cachedId = usernameToIdCache.get(cleaned.toLowerCase());
  if (cachedId) return cachedId;

  // First check cached group members (zero extra Roblox API calls!)
  const members = await fetchAllTargetGroupMembers();
  const lower = cleaned.toLowerCase();
  const matchedMember =
    members.find((m) => m.name.toLowerCase() === lower) ??
    members.find((m) => m.displayName.toLowerCase() === lower) ??
    members.find((m) => m.name.toLowerCase().includes(lower) || m.displayName.toLowerCase().includes(lower));
  if (matchedMember) {
    usernameToIdCache.set(lower, matchedMember.id, 5 * 60_000);
    return matchedMember.id;
  }

  // Exact lookup fallback via POST usernames (does NOT trigger users/search 429 rate limit)
  if (USERNAME_PATTERN.test(cleaned)) {
    const exact = await fetchJsonOrNull<{
      data?: Array<{ id?: number }>;
    }>('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [cleaned], excludeBannedUsers: false }),
    });
    const exactId = exact?.data?.[0]?.id;
    if (typeof exactId === 'number' && exactId > 0) {
      usernameToIdCache.set(lower, exactId, 5 * 60_000);
      return exactId;
    }
  }

  return null;
}

async function loadProfileById(userId: number): Promise<RobloxProfileData | null> {
  const cacheKey = `id:${userId}`;
  const cached = profileCache.get(cacheKey);
  if (cached) return cached;

  const userDetail = await fetchJsonOrNull<RobloxUserDetail>(
    `https://users.roblox.com/v1/users/${userId}`,
  );
  if (!userDetail || typeof userDetail.id !== 'number') {
    return null;
  }

  const [
    friendsRes,
    followersRes,
    followingsRes,
    historyRes,
    avatarThumbRes,
    headshotThumbRes,
    avatarDetailRes,
    groupsRes,
    gamesRes,
  ] = await Promise.all([
    fetchJsonOrNull<CountResponse>(`https://friends.roblox.com/v1/users/${userId}/friends/count`),
    fetchJsonOrNull<CountResponse>(`https://friends.roblox.com/v1/users/${userId}/followers/count`),
    fetchJsonOrNull<CountResponse>(
      `https://friends.roblox.com/v1/users/${userId}/followings/count`,
    ),
    fetchJsonOrNull<UsernameHistoryResponse>(
      `https://users.roblox.com/v1/users/${userId}/username-history?limit=10&sortOrder=Desc`,
    ),
    fetchJsonOrNull<ThumbnailResponse>(
      `https://thumbnails.roblox.com/v1/users/avatar?userIds=${userId}&size=720x720&format=Png&isCircular=false`,
    ),
    fetchJsonOrNull<ThumbnailResponse>(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=420x420&format=Png&isCircular=false`,
    ),
    fetchJsonOrNull<AvatarApiResponse>(`https://avatar.roblox.com/v1/users/${userId}/avatar`),
    fetchJsonOrNull<GroupsRolesResponse>(
      `https://groups.roblox.com/v1/users/${userId}/groups/roles`,
    ),
    fetchJsonOrNull<UserGamesResponse>(
      `https://games.roblox.com/v2/users/${userId}/games?accessFilter=2&limit=25&sortOrder=Desc`,
    ),
  ]);

  const rawAssets = (avatarDetailRes?.assets ?? []).slice(0, 24);
  const rawGroups = groupsRes?.data ?? [];
  const validGroups = rawGroups.filter((entry) => entry.group && typeof entry.group.id === 'number');
  const targetGroupEntry =
    validGroups.find((entry) => entry.group?.id === TARGET_GROUP_ID) ?? null;

  const sortedGroups = [...validGroups]
    .sort((a, b) => {
      const aTarget = a.group?.id === TARGET_GROUP_ID ? 1 : 0;
      const bTarget = b.group?.id === TARGET_GROUP_ID ? 1 : 0;
      if (aTarget !== bTarget) return bTarget - aTarget;
      const aOwner = a.group?.owner?.userId === userId ? 1 : 0;
      const bOwner = b.group?.owner?.userId === userId ? 1 : 0;
      if (aOwner !== bOwner) return bOwner - aOwner;
      return (b.group?.memberCount ?? 0) - (a.group?.memberCount ?? 0);
    })
    .slice(0, 18);

  const allGames = (gamesRes?.data ?? []).filter((g) => typeof g.id === 'number');
  const rawGames = [...allGames]
    .sort((a, b) => (b.placeVisits ?? 0) - (a.placeVisits ?? 0))
    .slice(0, 12);

  const assetIds = rawAssets.map((a) => a.id).filter((id) => Number.isInteger(id) && id > 0);
  const groupIds = sortedGroups
    .map((entry) => entry.group?.id ?? 0)
    .filter((id) => Number.isInteger(id) && id > 0);
  if (targetGroupEntry?.group?.id && !groupIds.includes(TARGET_GROUP_ID)) {
    groupIds.push(TARGET_GROUP_ID);
  }
  const universeIds = rawGames.map((g) => g.id).filter((id) => Number.isInteger(id) && id > 0);

  const [assetThumbsRes, groupThumbsRes, gameThumbsRes, gameStatsRes, targetGroupRoles] =
    await Promise.all([
      assetIds.length > 0
        ? fetchJsonOrNull<ThumbnailResponse>(
            `https://thumbnails.roblox.com/v1/assets?assetIds=${assetIds.join(',')}&size=150x150&format=Png`,
          )
        : Promise.resolve(null),
      groupIds.length > 0
        ? fetchJsonOrNull<ThumbnailResponse>(
            `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${groupIds.join(',')}&size=150x150&format=Png`,
          )
        : Promise.resolve(null),
      universeIds.length > 0
        ? fetchJsonOrNull<ThumbnailResponse>(
            `https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeIds.join(',')}&size=256x256&format=Png`,
          )
        : Promise.resolve(null),
      universeIds.length > 0
        ? fetchJsonOrNull<GameStatsResponse>(
            `https://games.roblox.com/v1/games?universeIds=${universeIds.join(',')}`,
          )
        : Promise.resolve(null),
      targetGroupEntry ? fetchTargetGroupRoles() : Promise.resolve([]),
    ]);

  const assetThumbMap = mapThumbnails(assetThumbsRes);
  const groupThumbMap = mapThumbnails(groupThumbsRes);
  const gameThumbMap = mapThumbnails(gameThumbsRes);

  const statsMap = new Map<number, NonNullable<GameStatsResponse['data']>[number]>();
  for (const stat of gameStatsRes?.data ?? []) {
    statsMap.set(stat.id, stat);
  }

  const assets: RobloxAvatarAsset[] = rawAssets.map((asset) => ({
    id: asset.id,
    name: asset.name,
    assetType: asset.assetType?.name ?? 'Item',
    imageUrl: assetThumbMap.get(asset.id) ?? null,
  }));

  const groups: RobloxGroup[] = sortedGroups.map((entry) => {
    const group = entry.group!;
    return {
      id: group.id,
      name: group.name,
      description: (group.description ?? '').trim().slice(0, 240),
      memberCount: typeof group.memberCount === 'number' ? group.memberCount : 0,
      roleName: entry.role?.name ?? 'Membro',
      roleRank: typeof entry.role?.rank === 'number' ? entry.role.rank : 0,
      isOwner: group.owner?.userId === userId,
      iconUrl: groupThumbMap.get(group.id) ?? null,
    };
  });

  const experiences: RobloxExperience[] = rawGames
    .map((game) => {
      const stat = statsMap.get(game.id);
      return {
        id: game.id,
        rootPlaceId: stat?.rootPlaceId ?? game.rootPlace?.id ?? null,
        name: stat?.name ?? game.name,
        description: ((stat?.description ?? game.description) ?? '').trim().slice(0, 240),
        visits: typeof stat?.visits === 'number' ? stat.visits : (game.placeVisits ?? 0),
        playing: typeof stat?.playing === 'number' ? stat.playing : 0,
        favoritedCount: typeof stat?.favoritedCount === 'number' ? stat.favoritedCount : 0,
        maxPlayers: typeof stat?.maxPlayers === 'number' ? stat.maxPlayers : null,
        created: stat?.created ?? game.created ?? '',
        updated: stat?.updated ?? game.updated ?? '',
        iconUrl: gameThumbMap.get(game.id) ?? null,
      };
    })
    .sort((a, b) => b.visits - a.visits);

  const avatarThumbMap = mapThumbnails(avatarThumbRes);
  const headshotThumbMap = mapThumbnails(headshotThumbRes);

  let targetGroup: TargetGroupMembership | null = null;
  if (targetGroupEntry?.group) {
    const g = targetGroupEntry.group;
    const apiKey = getOpenCloudKey();
    let currentRoleIds: number[] = [];
    if (typeof targetGroupEntry.role?.id === 'number') {
      currentRoleIds = [targetGroupEntry.role.id];
    }
    if (apiKey) {
      try {
        const membership = await fetchCloudMembership(userId, apiKey);
        if (membership.ok && membership.record) {
          const nonBaseIds = membership.record.roleIds.filter((id) => {
            const roleMeta = targetGroupRoles.find((r) => r.id === id);
            return roleMeta ? !roleMeta.isBase : true;
          });
          if (nonBaseIds.length > 0) {
            currentRoleIds = nonBaseIds;
          }
        }
      } catch {
        // Fall back to public current role if Cloud lookup fails
      }
    }

    targetGroup = {
      groupId: TARGET_GROUP_ID,
      groupName: g.name,
      groupIconUrl: groupThumbMap.get(TARGET_GROUP_ID) ?? null,
      currentRoleId:
        typeof targetGroupEntry.role?.id === 'number' ? targetGroupEntry.role.id : null,
      currentRoleIds,
      currentRoleName: targetGroupEntry.role?.name ?? 'Membro',
      currentRoleRank:
        typeof targetGroupEntry.role?.rank === 'number' ? targetGroupEntry.role.rank : 0,
      isOwner: g.owner?.userId === userId,
      canManageRanks: Boolean(apiKey),
      roles: targetGroupRoles,
    };
  }

  const profile: RobloxProfileData = {
    id: userDetail.id,
    name: userDetail.name,
    displayName: userDetail.displayName || userDetail.name,
    description: typeof userDetail.description === 'string' ? userDetail.description.trim() : '',
    created: userDetail.created,
    isBanned: Boolean(userDetail.isBanned),
    hasVerifiedBadge: Boolean(userDetail.hasVerifiedBadge),
    counts: {
      friends: typeof friendsRes?.count === 'number' ? friendsRes.count : null,
      followers: typeof followersRes?.count === 'number' ? followersRes.count : null,
      followings: typeof followingsRes?.count === 'number' ? followingsRes.count : null,
    },
    usernameHistory: (historyRes?.data ?? [])
      .map((item) => item.name)
      .filter((n): n is string => typeof n === 'string' && n.length > 0),
    avatar: {
      avatarUrl: avatarThumbMap.get(userId) ?? null,
      headshotUrl: headshotThumbMap.get(userId) ?? null,
      playerAvatarType: avatarDetailRes?.playerAvatarType ?? 'R15',
      scales: avatarDetailRes?.scales ?? null,
      assets,
    },
    groups,
    groupsTotal: validGroups.length,
    experiences,
    experiencesTotal: allGames.length,
    targetGroup,
  };

  profileCache.set(cacheKey, profile, 60_000);
  return profile;
}

const ROBLOX_OAUTH_AUTHORIZE_URL = 'https://apis.roblox.com/oauth/v1/authorize';
const ROBLOX_OAUTH_TOKEN_URL = 'https://apis.roblox.com/oauth/v1/token';
const ROBLOX_OAUTH_USERINFO_URL = 'https://apis.roblox.com/oauth/v1/userinfo';
const ROBLOX_OAUTH_REVOKE_URL = 'https://apis.roblox.com/oauth/v1/token/revoke';
const ROBLOX_OAUTH_SCOPE = 'openid profile';

function isSafeRobloxProfileUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname !== 'www.roblox.com' && parsed.hostname !== 'roblox.com') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/auth/url', (_req: Request, res: Response) => {
  const clientId = getRobloxClientId();
  const clientSecret = getRobloxClientSecret();
  if (!clientId || !clientSecret) {
    res.status(503).json({
      configured: false,
      error:
        'Configure ROBLOX_CLIENT_ID e ROBLOX_CLIENT_SECRET nos Secrets do servidor para ativar o login com Roblox.',
    });
    return;
  }

  const { state, nonce, codeChallenge } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...OAUTH_STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: ROBLOX_OAUTH_SCOPE,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  res.json({ url: `${ROBLOX_OAUTH_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, OAUTH_STATE_COOKIE_BASE);

  if (error) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Login cancelado ou recusado no Roblox.'));
    return;
  }

  const stateResult = consumeOAuthState(state, stateNonce);
  if (!code || !stateResult.valid) {
    res
      .status(400)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          false,
          'Sessão de login expirada ou inválida. Tente entrar novamente.',
        ),
      );
    return;
  }

  const clientId = getRobloxClientId();
  const clientSecret = getRobloxClientSecret();
  if (!clientId || !clientSecret) {
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Credenciais OAuth do Roblox não configuradas.'));
    return;
  }

  try {
    const exchangeToken = async (useBasicAuth: boolean) => {
      const tokenController = new AbortController();
      const tokenTimer = setTimeout(() => tokenController.abort(), REQUEST_TIMEOUT_MS);
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      };
      const formParams = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
        code_verifier: stateResult.codeVerifier,
      });

      if (useBasicAuth) {
        const encoded = Buffer.from(
          `${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`,
          'utf8',
        ).toString('base64');
        headers['Authorization'] = `Basic ${encoded}`;
      } else {
        formParams.set('client_id', clientId);
        formParams.set('client_secret', clientSecret);
      }

      try {
        const resp = await fetch(ROBLOX_OAUTH_TOKEN_URL, {
          method: 'POST',
          signal: tokenController.signal,
          headers,
          body: formParams,
        });
        const data = (await resp.json().catch(() => null)) as {
          access_token?: string;
          refresh_token?: string;
          error?: string;
          error_description?: string;
        } | null;
        return { resp, data };
      } finally {
        clearTimeout(tokenTimer);
      }
    };

    let { resp: tokenResp, data: tokenData } = await exchangeToken(false);
    if (!tokenResp.ok && (tokenResp.status === 400 || tokenResp.status === 401)) {
      const errText = `${tokenData?.error ?? ''} ${tokenData?.error_description ?? ''}`.toLowerCase();
      if (errText.includes('credential') || errText.includes('invalid_client')) {
        ({ resp: tokenResp, data: tokenData } = await exchangeToken(true));
      }
    }

    if (!tokenResp.ok || !tokenData?.access_token) {
      throw new Error(tokenData?.error_description || tokenData?.error || 'Token exchange failed');
    }

    const infoController = new AbortController();
    const infoTimer = setTimeout(() => infoController.abort(), REQUEST_TIMEOUT_MS);
    let userInfoResp: globalThis.Response;
    try {
      userInfoResp = await fetch(ROBLOX_OAUTH_USERINFO_URL, {
        method: 'GET',
        signal: infoController.signal,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      });
    } finally {
      clearTimeout(infoTimer);
    }

    const userInfo = (await userInfoResp.json().catch(() => null)) as {
      sub?: string;
      preferred_username?: string;
      name?: string;
      nickname?: string;
      picture?: string;
      profile?: string;
    } | null;

    const userId = Number(userInfo?.sub);
    if (!userInfoResp.ok || !Number.isSafeInteger(userId) || userId <= 0) {
      throw new Error('UserInfo lookup failed');
    }

    const username =
      (typeof userInfo?.preferred_username === 'string' && userInfo.preferred_username.trim()) ||
      (typeof userInfo?.name === 'string' && userInfo.name.trim()) ||
      `user_${userId}`;
    const displayName =
      (typeof userInfo?.nickname === 'string' && userInfo.nickname.trim()) ||
      (typeof userInfo?.name === 'string' && userInfo.name.trim()) ||
      username;

    // Verify membership in target Roblox group (395546669) before creating a session
    const groupsRes = await fetchJsonOrNull<GroupsRolesResponse>(
      `https://groups.roblox.com/v1/users/${userId}/groups/roles`,
    );
    if (!groupsRes || !Array.isArray(groupsRes.data)) {
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            `Não foi possível verificar se a conta @${username} está no grupo ${TARGET_GROUP_ID}. Tente novamente.`,
          ),
        );
      return;
    }

    const membershipEntry = groupsRes.data.find(
      (entry) => entry.group?.id === TARGET_GROUP_ID,
    );
    if (!membershipEntry?.group) {
      const revokeController = new AbortController();
      const revokeTimer = setTimeout(() => revokeController.abort(), 3000);
      try {
        await fetch(ROBLOX_OAUTH_REVOKE_URL, {
          method: 'POST',
          signal: revokeController.signal,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            token: tokenData.access_token,
            client_id: clientId,
            client_secret: clientSecret,
          }),
        });
      } catch {
        // Best-effort revocation when membership check denies access
      } finally {
        clearTimeout(revokeTimer);
      }

      res
        .status(403)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            `Acesso negado: a conta @${username} não faz parte do grupo EB do SIT (${TARGET_GROUP_ID}).`,
          ),
        );
      return;
    }

    let avatarUrl = isSafeImageUrl(userInfo?.picture);
    if (!avatarUrl) {
      const headshots = await fetchUserHeadshots([userId], '150x150').catch(() => new Map<number, string>());
      avatarUrl = headshots.get(userId) ?? null;
    }

    const authUser: RobloxAuthUser = {
      id: userId,
      username,
      displayName,
      avatarUrl,
      profileUrl: isSafeRobloxProfileUrl(userInfo?.profile) ?? `https://www.roblox.com/users/${userId}/profile`,
      groupRoleName: membershipEntry.role?.name ?? null,
      groupRoleRank: typeof membershipEntry.role?.rank === 'number' ? membershipEntry.role.rank : null,
    };

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveOAuthSession(sessionId, tokenData.access_token, tokenData.refresh_token ?? null, authUser);

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...OAUTH_SESSION_COOKIE_BASE,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Roblox OAuth callback error:', err);
    const errMessage = err instanceof Error ? err.message.toLowerCase() : '';
    const userMessage =
      errMessage.includes('credential') || errMessage.includes('invalid_client')
        ? 'ROBLOX_CLIENT_ID ou ROBLOX_CLIENT_SECRET está incorreto nos Secrets. Gere um novo Segredo no app OAuth do Roblox e atualize ROBLOX_CLIENT_SECRET.'
        : 'Erro ao validar o login no Roblox. Tente novamente.';
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, userMessage));
  }
});

async function buildPanelAuthUser(username: string): Promise<RobloxAuthUser> {
  const cleanUsername = username.trim().replace(/^@+/, '');
  const resolvedId = await resolveUserId(cleanUsername).catch(() => null);
  if (!resolvedId) {
    return {
      id: 0,
      username: cleanUsername,
      displayName: cleanUsername,
      avatarUrl: null,
      profileUrl: null,
    };
  }

  const [usersInfo, headshots] = await Promise.all([
    fetchBatchUsersInfo([resolvedId]).catch(() => new Map<number, { name: string; displayName: string; hasVerifiedBadge: boolean }>()),
    fetchUserHeadshots([resolvedId], '420x420').catch(() => new Map<number, string>()),
  ]);

  const info = usersInfo.get(resolvedId);
  const avatarUrl = headshots.get(resolvedId) ?? null;

  return {
    id: resolvedId,
    username: info?.name ?? cleanUsername,
    displayName: info?.displayName ?? info?.name ?? cleanUsername,
    avatarUrl,
    profileUrl: `https://www.roblox.com/users/${resolvedId}/profile`,
  };
}

app.post('/api/auth/panel-setup', async (req: Request, res: Response) => {
  if (!isTrustedPanelOrigin(req)) {
    res.status(403).json({ error: 'Origem da requisição não permitida.' });
    return;
  }

  const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

  const result = claimPanelCredential(rawUsername, rawPassword);
  if (!result.ok) {
    res.status(409).json({ error: result.error });
    return;
  }

  const authUser = await buildPanelAuthUser(result.username);
  const sessionId = crypto.randomBytes(32).toString('hex');
  saveOAuthSession(sessionId, '', null, authUser);

  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    ...OAUTH_SESSION_COOKIE_BASE,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.json({
    ok: true,
    user: authUser,
    setupRequired: false,
  });
});

app.post('/api/auth/panel-login', async (req: Request, res: Response) => {
  if (!isTrustedPanelOrigin(req)) {
    res.status(403).json({ error: 'Origem da requisição não permitida.' });
    return;
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkLoginRateLimit(clientIp)) {
    res.status(429).json({
      error: 'Muitas tentativas incorretas. Aguarde alguns minutos e tente novamente.',
    });
    return;
  }

  if (isPanelSetupRequired()) {
    res.status(409).json({
      setupRequired: true,
      error: 'Defina primeiro o nick e a senha do painel.',
    });
    return;
  }

  const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

  const check = verifyPanelCredential(rawUsername, rawPassword);
  if (!check.ok) {
    recordLoginFailure(clientIp);
    res.status(401).json({ error: 'Nick ou senha incorretos.' });
    return;
  }

  clearLoginFailures(clientIp);

  const authUser = await buildPanelAuthUser(check.username);
  const sessionId = crypto.randomBytes(32).toString('hex');
  saveOAuthSession(sessionId, '', null, authUser);

  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    ...OAUTH_SESSION_COOKIE_BASE,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.json({
    ok: true,
    user: authUser,
  });
});

app.get('/api/auth/status', (req: Request, res: Response) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getOAuthSession(sid);
  res.json({
    configured: getPanelAuthMode() !== 'unclaimed',
    oauthConfigured: isRobloxOAuthConfigured(),
    setupRequired: isPanelSetupRequired(),
    connected: Boolean(session),
    user: session?.user ?? null,
  });
});

app.post('/api/auth/logout', async (req: Request, res: Response) => {
  if (!isTrustedPanelOrigin(req)) {
    res.status(403).json({ error: 'Origem da requisição não permitida.' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const removed = deleteOAuthSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, OAUTH_SESSION_COOKIE_BASE);

  if (removed?.accessToken && isRobloxOAuthConfigured()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      await fetch(ROBLOX_OAUTH_REVOKE_URL, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          token: removed.accessToken,
          client_id: getRobloxClientId(),
          client_secret: getRobloxClientSecret(),
        }),
      });
    } catch {
      // Best-effort token revocation on logout
    } finally {
      clearTimeout(timer);
    }
  }

  res.json({ ok: true });
});

app.get('/api/roblox/featured', async (_req: Request, res: Response) => {
  const cached = featuredCache.get('featured');
  if (cached) {
    res.json({ creators: cached });
    return;
  }

  try {
    const members = await fetchAllTargetGroupMembers();
    const creators: FeaturedCreator[] = members.slice(0, 15).map((member) => ({
      id: member.id,
      name: member.name,
      displayName: member.displayName,
      hasVerifiedBadge: member.hasVerifiedBadge,
      headshotUrl: member.headshotUrl,
      tagline: member.roleName ?? `Rank ${member.roleRank ?? 1}`,
    }));

    featuredCache.set('featured', creators, 60_000);
    res.json({ creators });
  } catch {
    res.status(502).json({ error: 'Não foi possível carregar os integrantes do grupo.' });
  }
});

app.get('/api/roblox/search', async (req: Request, res: Response) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().replace(/^@+/, '') : '';
  if (!rawQuery) {
    try {
      const members = await fetchAllTargetGroupMembers();
      res.json({ results: members.slice(0, 10) });
    } catch {
      res.json({ results: [] });
    }
    return;
  }

  if (!SEARCH_QUERY_PATTERN.test(rawQuery)) {
    res.status(400).json({ error: 'Use apenas letras, números, underline, ponto ou espaço.' });
    return;
  }

  const cacheKey = rawQuery.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached) {
    res.json({ results: cached });
    return;
  }

  try {
    const members = await fetchAllTargetGroupMembers();
    const filtered = members.filter(
      (member) =>
        member.name.toLowerCase().includes(cacheKey) ||
        member.displayName.toLowerCase().includes(cacheKey) ||
        (member.roleName ?? '').toLowerCase().includes(cacheKey) ||
        String(member.id) === cacheKey,
    );

    let results = filtered.slice(0, 10);

    // If someone joined the group moments ago and isn't in the 90s cache yet, do one exact lookup
    if (results.length === 0 && (USERNAME_PATTERN.test(rawQuery) || NUMERIC_ID_PATTERN.test(rawQuery))) {
      const exactMember = await resolveExactMemberSuggestion(rawQuery);
      if (exactMember) {
        results = [exactMember];
        groupMembersCache.delete('members');
      }
    }

    searchCache.set(cacheKey, results, 15_000);
    res.json({ results });
  } catch {
    res.status(502).json({ error: 'Não foi possível consultar os integrantes do grupo agora.' });
  }
});

app.get('/api/roblox/profile/:query', async (req: Request, res: Response) => {
  const rawQuery = typeof req.params.query === 'string' ? req.params.query.trim().replace(/^@+/, '') : '';
  if (!rawQuery || !SEARCH_QUERY_PATTERN.test(rawQuery)) {
    res.status(400).json({ error: 'Digite um nick válido do Roblox (3 a 20 caracteres).' });
    return;
  }

  try {
    const userId = await resolveUserId(rawQuery);
    if (!userId) {
      res.status(404).json({
        error: `"${rawQuery}" não faz parte do grupo Exército Brasileiro do SIT (${TARGET_GROUP_ID}).`,
      });
      return;
    }

    const profile = await loadProfileById(userId);
    if (!profile) {
      res.status(404).json({ error: `Perfil não encontrado para "${rawQuery}".` });
      return;
    }

    if (!profile.targetGroup) {
      res.status(404).json({
        error: `@${profile.name} não faz parte do grupo Exército Brasileiro do SIT (${TARGET_GROUP_ID}).`,
      });
      return;
    }

    res.json({ profile });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message === 'HTTP_429') {
      res.status(429).json({
        error: 'O Roblox limitou temporariamente as consultas. Aguarde alguns segundos.',
      });
      return;
    }
    res.status(502).json({ error: 'Falha ao carregar o perfil do Roblox. Tente novamente.' });
  }
});

app.get('/api/roblox/profile-by-id/:id', async (req: Request, res: Response) => {
  const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!NUMERIC_ID_PATTERN.test(rawId)) {
    res.status(400).json({ error: 'ID de usuário inválido.' });
    return;
  }

  const userId = Number(rawId);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    res.status(400).json({ error: 'ID de usuário inválido.' });
    return;
  }

  try {
    const profile = await loadProfileById(userId);
    if (!profile) {
      res.status(404).json({ error: 'Perfil não encontrado para este ID.' });
      return;
    }
    if (!profile.targetGroup) {
      res.status(404).json({
        error: `@${profile.name} não faz parte do grupo Exército Brasileiro do SIT (${TARGET_GROUP_ID}).`,
      });
      return;
    }
    res.json({ profile });
  } catch {
    res.status(502).json({ error: 'Falha ao carregar o perfil do Roblox. Tente novamente.' });
  }
});

app.get(`/api/roblox/group/${TARGET_GROUP_ID}/roles`, async (_req: Request, res: Response) => {
  try {
    const roles = await fetchTargetGroupRoles();
    res.json({
      groupId: TARGET_GROUP_ID,
      canManageRanks: hasOpenCloudKey(),
      roles,
    });
  } catch {
    res.status(502).json({ error: 'Não foi possível carregar as patentes do grupo.' });
  }
});

app.post(`/api/roblox/group/${TARGET_GROUP_ID}/set-rank`, async (req: Request, res: Response) => {
  const originHeader = req.get('origin');
  const expectedHost = req.get('x-forwarded-host') ?? req.get('host');
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host;
      if (isRobloxOAuthConfigured() && !isAllowedRequestOrigin(originHeader) && originHost !== expectedHost) {
        res.status(403).json({ error: 'Origem da requisição não permitida.' });
        return;
      }
      if (expectedHost && originHost !== expectedHost) {
        res.status(403).json({ error: 'Origem da requisição não permitida.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Origem da requisição inválida.' });
      return;
    }
  }

  const rawUserId = req.body?.userId;
  const rawRoleId = req.body?.roleId;

  if (
    typeof rawUserId !== 'number' ||
    !Number.isSafeInteger(rawUserId) ||
    rawUserId <= 0 ||
    typeof rawRoleId !== 'number' ||
    !Number.isSafeInteger(rawRoleId) ||
    rawRoleId <= 0
  ) {
    res.status(400).json({ error: 'ID do jogador ou da patente inválido.' });
    return;
  }

  const apiKey = getOpenCloudKey();
  if (!apiKey) {
    res.status(503).json({
      configured: false,
      error:
        'A alteração real de patente requer a chave ROBLOX_OPEN_CLOUD_API_KEY configurada no painel de Secrets do servidor.',
    });
    return;
  }

  const extractRobloxError = (rawText: string): string => {
    try {
      const parsed = JSON.parse(rawText) as {
        code?: string;
        message?: string;
        error?: string;
        errors?: Array<{ code?: number | string; message?: string }>;
      };
      const candidate =
        parsed.message ??
        parsed.errors?.[0]?.message ??
        parsed.error ??
        (typeof parsed.code === 'string' ? parsed.code : '');
      return candidate.replace(/[\r\n]+/g, ' ').trim().slice(0, 160);
    } catch {
      return rawText.replace(/[\r\n]+/g, ' ').trim().slice(0, 160);
    }
  };

  try {
    const [roles, groupsRes] = await Promise.all([
      fetchTargetGroupRoles(),
      fetchJsonOrNull<GroupsRolesResponse>(
        `https://groups.roblox.com/v1/users/${rawUserId}/groups/roles`,
      ),
    ]);

    const selectedRole = roles.find((r) => r.id === rawRoleId);
    if (!selectedRole) {
      res.status(404).json({ error: 'Patente não encontrada neste grupo.' });
      return;
    }
    if (!selectedRole.assignable) {
      res.status(400).json({
        error: 'O Roblox não permite atribuir a patente de Criador, Visitante ou cargo base via API.',
      });
      return;
    }

    const membershipEntry = (groupsRes?.data ?? []).find(
      (entry) => entry.group?.id === TARGET_GROUP_ID,
    );
    if (!membershipEntry?.group) {
      res.status(404).json({ error: `Este jogador não está no grupo ${TARGET_GROUP_ID}.` });
      return;
    }
    if (membershipEntry.group.owner?.userId === rawUserId) {
      res.status(400).json({
        error: 'Não é possível alterar a patente do criador do grupo.',
      });
      return;
    }

    const membershipResult = await fetchCloudMembership(rawUserId, apiKey);
    if (!membershipResult.ok) {
      const cleanDetail = extractRobloxError(membershipResult.bodyText);
      const lower = cleanDetail.toLowerCase();
      if (membershipResult.status === 401 || membershipResult.status === 403) {
        if (lower.includes('ip') || lower.includes('address')) {
          res.status(502).json({
            error: `O Roblox bloqueou o acesso (${membershipResult.status}): verifique em "Accepted IP Addresses" se 0.0.0.0/0 está liberado.${cleanDetail ? ` (${cleanDetail})` : ''}`,
          });
          return;
        }
        res.status(502).json({
          error: `A chave ROBLOX_OPEN_CLOUD_API_KEY foi recusada pelo Roblox (${membershipResult.status}).${cleanDetail ? ` Motivo: ${cleanDetail}` : ''}`,
        });
        return;
      }
      res.status(502).json({
        error: `Não foi possível localizar o membro no grupo (${membershipResult.status}).${cleanDetail ? ` Motivo: ${cleanDetail}` : ''}`,
      });
      return;
    }

    const membership = membershipResult.record;
    if (!membership) {
      res.status(404).json({
        error: 'Membro não localizado na API Open Cloud deste grupo.',
      });
      return;
    }

    const callRoleAction = async (url: string, method: 'POST' | 'PATCH', roleId: number) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch(url, {
          method,
          signal: controller.signal,
          headers: {
            'x-api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            role: `groups/${TARGET_GROUP_ID}/roles/${roleId}`,
          }),
        });
        const bodyText = response.ok ? '' : await response.text().catch(() => '');
        return { ok: response.ok, status: response.status, bodyText };
      } finally {
        clearTimeout(timer);
      }
    };

    const alreadyHasTarget = membership.roleIds.includes(selectedRole.id);
    if (!alreadyHasTarget) {
      let assignResult = await callRoleAction(
        `https://apis.roblox.com/cloud/v2/${membership.path}:assignRole`,
        'POST',
        selectedRole.id,
      );

      if (
        !assignResult.ok &&
        (assignResult.status === 404 || assignResult.status === 405)
      ) {
        assignResult = await callRoleAction(
          `https://apis.roblox.com/cloud/v2/${membership.path}`,
          'PATCH',
          selectedRole.id,
        );
      }

      if (!assignResult.ok) {
        const cleanDetail = extractRobloxError(assignResult.bodyText);
        const lower = cleanDetail.toLowerCase();
        const isAlreadyAssigned =
          assignResult.status === 409 ||
          lower.includes('already') ||
          lower.includes('duplicate');

        if (!isAlreadyAssigned) {
          if (assignResult.status === 403 || assignResult.status === 401) {
            res.status(403).json({
              error: `Falta permissão para atribuir essa patente (${assignResult.status}).${cleanDetail ? ` Detalhe: ${cleanDetail}` : ''}`,
            });
            return;
          }
          res.status(502).json({
            error: `O Roblox recusou a alteração da patente (${assignResult.status}).${cleanDetail ? ` Detalhe: ${cleanDetail}` : ''}`,
          });
          return;
        }
      }
    }

    // Remove all previous non-base, non-owner roles so the player cleanly holds only the chosen rank
    const roleIdsToRemove = membership.roleIds.filter((existingId) => {
      if (existingId === selectedRole.id) return false;
      const meta = roles.find((r) => r.id === existingId);
      if (!meta) return false;
      if (meta.isBase || meta.rank <= 0 || meta.rank >= 255) return false;
      return true;
    });

    let removedCount = 0;
    const failedRemovals: number[] = [];
    for (const oldRoleId of roleIdsToRemove) {
      const unassignRes = await callRoleAction(
        `https://apis.roblox.com/cloud/v2/${membership.path}:unassignRole`,
        'POST',
        oldRoleId,
      );
      if (unassignRes.ok) {
        removedCount += 1;
      } else {
        failedRemovals.push(oldRoleId);
      }
    }

    profileCache.delete(`id:${rawUserId}`);
    targetGroupRolesCache.delete('roles');
    groupMembersCache.delete('members');
    featuredCache.delete('featured');

    res.json({
      success: true,
      userId: rawUserId,
      roleId: selectedRole.id,
      roleName: selectedRole.name,
      roleRank: selectedRole.rank,
      removedCount,
      assignedRoleIds: [selectedRole.id, ...failedRemovals],
    });
  } catch {
    res.status(502).json({ error: 'Erro ao comunicar com a API do Roblox para alterar a patente.' });
  }
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BloxBusca server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
