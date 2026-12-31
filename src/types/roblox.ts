export interface RobloxSearchSuggestion {
  id: number;
  name: string;
  displayName: string;
  hasVerifiedBadge: boolean;
  headshotUrl: string | null;
  previousUsernames: string[];
  roleName?: string;
  roleRank?: number;
}

export interface RobloxAvatarAsset {
  id: number;
  name: string;
  assetType: string;
  imageUrl: string | null;
}

export interface RobloxAvatarDetails {
  avatarUrl: string | null;
  headshotUrl: string | null;
  playerAvatarType: 'R6' | 'R15' | string;
  scales: {
    height: number;
    width: number;
    head: number;
    depth: number;
    proportion: number;
    bodyType: number;
  } | null;
  assets: RobloxAvatarAsset[];
}

export interface RobloxGroup {
  id: number;
  name: string;
  memberCount: number;
  roleName: string;
  roleRank: number;
  isOwner: boolean;
  iconUrl: string | null;
  description: string;
}

export interface TargetGroupRole {
  id: number;
  name: string;
  rank: number;
  memberCount: number;
  assignable: boolean;
  isBase?: boolean;
}

export interface TargetGroupMembership {
  groupId: number;
  groupName: string;
  groupIconUrl: string | null;
  currentRoleId: number | null;
  currentRoleIds: number[];
  currentRoleName: string;
  currentRoleRank: number;
  isOwner: boolean;
  canManageRanks: boolean;
  roles: TargetGroupRole[];
}

export interface RobloxExperience {
  id: number;
  rootPlaceId: number | null;
  name: string;
  description: string;
  visits: number;
  playing: number;
  favoritedCount: number;
  maxPlayers: number | null;
  created: string;
  updated: string;
  iconUrl: string | null;
}

export interface RobloxProfileData {
  id: number;
  name: string;
  displayName: string;
  description: string;
  created: string;
  isBanned: boolean;
  hasVerifiedBadge: boolean;
  counts: {
    friends: number | null;
    followers: number | null;
    followings: number | null;
  };
  usernameHistory: string[];
  avatar: RobloxAvatarDetails;
  groups: RobloxGroup[];
  groupsTotal: number;
  experiences: RobloxExperience[];
  experiencesTotal: number;
  targetGroup: TargetGroupMembership | null;
}

export interface RecentProfileEntry {
  id: number;
  name: string;
  displayName: string;
  hasVerifiedBadge: boolean;
  headshotUrl: string | null;
  viewedAt: string;
}

export interface FeaturedCreator {
  id: number;
  name: string;
  displayName: string;
  hasVerifiedBadge: boolean;
  headshotUrl: string | null;
  tagline: string;
}
