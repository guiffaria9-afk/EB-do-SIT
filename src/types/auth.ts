export interface RobloxAuthUser {
  id: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  profileUrl: string | null;
  groupRoleName?: string | null;
  groupRoleRank?: number | null;
}

export interface AuthStatusResponse {
  configured: boolean;
  oauthConfigured: boolean;
  setupRequired: boolean;
  connected: boolean;
  user: RobloxAuthUser | null;
}
