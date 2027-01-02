import crypto from 'node:crypto';
import type { Request } from 'express';
import { getExpectedOrigin } from './oauthHelpers.ts';

interface ClaimedPanelCredential {
  usernameLower: string;
  username: string;
  salt: string;
  passwordHash: string;
}

interface RateLimitEntry {
  failures: number;
  resetAt: number;
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_WINDOW = 10;
const MAX_RATE_LIMIT_IPS = 2000;

const globalStore = globalThis as typeof globalThis & {
  __panelClaimedCredential?: ClaimedPanelCredential | null;
  __panelLoginRateLimits?: Map<string, RateLimitEntry>;
};

const loginRateLimits = (globalStore.__panelLoginRateLimits ??= new Map());

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getEnvUsername(): string {
  return stripWrappingQuotes(process.env['PANEL_LOGIN_USERNAME'] ?? '').replace(/^@+/, '');
}

function getEnvPassword(): string {
  return stripWrappingQuotes(process.env['PANEL_LOGIN_PASSWORD'] ?? '');
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function safeEqualUtf8(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getPanelAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (getEnvUsername() && getEnvPassword()) return 'env';
  if (globalStore.__panelClaimedCredential) return 'claimed';
  return 'unclaimed';
}

export function isPanelSetupRequired(): boolean {
  return getPanelAuthMode() === 'unclaimed';
}

export function claimPanelCredential(
  rawUsername: string,
  rawPassword: string,
): { ok: true; username: string } | { ok: false; error: string } {
  if (getPanelAuthMode() !== 'unclaimed') {
    return { ok: false, error: 'O acesso do painel já foi configurado.' };
  }

  const username = rawUsername.trim().replace(/^@+/, '');
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return { ok: false, error: 'Digite um nick válido do Roblox (3 a 20 caracteres).' };
  }
  if (rawPassword.length < 4 || rawPassword.length > 128) {
    return { ok: false, error: 'A senha do painel deve ter entre 4 e 128 caracteres.' };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(rawPassword, salt);

  globalStore.__panelClaimedCredential = {
    usernameLower: username.toLowerCase(),
    username,
    salt,
    passwordHash,
  };

  return { ok: true, username };
}

export function verifyPanelCredential(
  rawUsername: string,
  rawPassword: string,
): { ok: true; username: string } | { ok: false } {
  const username = rawUsername.trim().replace(/^@+/, '');
  if (!username || !rawPassword) return { ok: false };

  const mode = getPanelAuthMode();
  if (mode === 'env') {
    const expectedUser = getEnvUsername();
    const expectedPassword = getEnvPassword();
    const userMatches = safeEqualUtf8(username.toLowerCase(), expectedUser.toLowerCase());
    const salt = crypto.randomBytes(16).toString('hex');
    const expectedHash = hashPassword(expectedPassword, salt);
    const actualHash = hashPassword(rawPassword, salt);
    const passMatches = safeEqualHex(actualHash, expectedHash);
    if (userMatches && passMatches) {
      return { ok: true, username: expectedUser };
    }
    return { ok: false };
  }

  if (mode === 'claimed' && globalStore.__panelClaimedCredential) {
    const stored = globalStore.__panelClaimedCredential;
    const userMatches = safeEqualUtf8(username.toLowerCase(), stored.usernameLower);
    const actualHash = hashPassword(rawPassword, stored.salt);
    const passMatches = safeEqualHex(actualHash, stored.passwordHash);
    if (userMatches && passMatches) {
      return { ok: true, username: stored.username };
    }
    return { ok: false };
  }

  return { ok: false };
}

export function isTrustedPanelOrigin(req: Request): boolean {
  const originHeader = req.get('origin');
  if (!originHeader) return true;
  if (originHeader === getExpectedOrigin()) return true;
  const expectedHost = req.get('x-forwarded-host') ?? req.get('host');
  if (!expectedHost) return false;
  try {
    return new URL(originHeader).host === expectedHost;
  } catch {
    return false;
  }
}

export function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginRateLimits.get(ip);
  if (!entry) return true;
  if (entry.resetAt <= now) {
    loginRateLimits.delete(ip);
    return true;
  }
  return entry.failures < MAX_FAILURES_PER_WINDOW;
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const existing = loginRateLimits.get(ip);
  if (existing && existing.resetAt > now) {
    existing.failures += 1;
    return;
  }
  while (loginRateLimits.size >= MAX_RATE_LIMIT_IPS) {
    const oldest = loginRateLimits.keys().next().value;
    if (!oldest) break;
    loginRateLimits.delete(oldest);
  }
  loginRateLimits.set(ip, { failures: 1, resetAt: now + RATE_WINDOW_MS });
}

export function clearLoginFailures(ip: string): void {
  loginRateLimits.delete(ip);
}
