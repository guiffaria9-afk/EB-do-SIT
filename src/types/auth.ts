export interface RobloxAuthUser {
  id: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  profileUrl: string | null;
}

export interface AuthStatusResponse {
  configured: boolean;
  connected: boolean;
  user: RobloxAuthUser | null;
}
