import { X } from 'lucide-react';
import type { RobloxProfileData } from '../types/roblox';
import { GroupRanksPanel } from './GroupRanksPanel';
import { SafeImage } from './SafeImage';

interface ProfileViewProps {
  profile: RobloxProfileData;
  onClose: () => void;
  onRankUpdated: (
    roleId: number,
    roleName: string,
    roleRank: number,
    assignedRoleIds: number[],
  ) => void;
}

export function ProfileView({ profile, onClose, onRankUpdated }: ProfileViewProps) {
  if (!profile.targetGroup) {
    return null;
  }

  return (
    <section
      className="rounded-2xl border border-[#D5DBC9] bg-white overflow-hidden"
      aria-label={`Alterar patente de ${profile.displayName}`}
    >
      {/* Compact Member Header */}
      <div className="px-6 py-5 sm:px-8 border-b border-[#DCE1D4] bg-[#F7F9F5] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <SafeImage
            src={profile.avatar.headshotUrl}
            alt={`Foto de ${profile.displayName}`}
            fallbackText={profile.displayName}
            className="h-12 w-12 rounded-full object-cover bg-[#ECEFE8] ring-2 ring-[#C9A227]/40 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[#142016] truncate">
              {profile.displayName}
            </h2>
            <p className="text-sm text-[#5B6B5D] truncate">
              @{profile.name}
              <span className="mx-2 text-[#CBD2C4]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-xs">ID {profile.id}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar painel do integrante"
          className="p-2 rounded-lg text-[#5B6B5D] hover:text-[#142016] hover:bg-[#E7ECE2] transition-colors cursor-pointer shrink-0"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Direct Rank Management Panel */}
      <div className="p-6 sm:p-8">
        <GroupRanksPanel
          userId={profile.id}
          username={profile.name}
          targetGroup={profile.targetGroup}
          onRankUpdated={onRankUpdated}
        />
      </div>
    </section>
  );
}
