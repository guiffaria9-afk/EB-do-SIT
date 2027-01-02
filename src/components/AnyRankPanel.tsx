import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
} from 'lucide-react';
import type { FeaturedCreator, RobloxProfileData } from '../types/roblox';
import { SearchBar } from './SearchBar';
import { SafeImage } from './SafeImage';

interface AnyRankPanelProps {
  groupMembers: FeaturedCreator[];
  isLoadingMembers: boolean;
  onBackHome: () => void;
  onMemberRoleChanged: (userId: number, roleName: string) => void;
}

export function AnyRankPanel({
  groupMembers,
  isLoadingMembers,
  onBackHome,
  onMemberRoleChanged,
}: AnyRankPanelProps) {
  const [selectedProfile, setSelectedProfile] = useState<RobloxProfileData | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    setFeedback(null);
  }, [selectedProfile?.id]);

  async function loadMember(query: string, userId?: number) {
    const cleaned = query.trim().replace(/^@+/, '');
    if (!cleaned && !userId) return;

    const currentReq = ++reqIdRef.current;
    setIsLoadingProfile(true);
    setFeedback(null);

    const endpoint = userId
      ? `/api/roblox/profile-by-id/${userId}`
      : `/api/roblox/profile/${encodeURIComponent(cleaned)}`;

    try {
      const res = await fetch(endpoint);
      const data = (await res.json()) as { profile?: RobloxProfileData; error?: string };
      if (currentReq !== reqIdRef.current) return;

      if (!res.ok || !data.profile || !data.profile.targetGroup) {
        setSelectedProfile(null);
        setFeedback({
          type: 'error',
          message:
            data.error ??
            `"${cleaned}" não faz parte do grupo Exército Brasileiro do SIT (395546669).`,
        });
        return;
      }

      setSelectedProfile(data.profile);
    } catch {
      if (currentReq !== reqIdRef.current) return;
      setSelectedProfile(null);
      setFeedback({
        type: 'error',
        message: 'Não foi possível carregar este integrante agora. Tente novamente.',
      });
    } finally {
      if (currentReq === reqIdRef.current) {
        setIsLoadingProfile(false);
      }
    }
  }

  async function handleAssignRole(roleId: number, roleName: string, roleRank: number) {
    if (!selectedProfile?.targetGroup || updatingRoleId !== null) return;

    const groupId = selectedProfile.targetGroup.groupId;
    setUpdatingRoleId(roleId);
    setFeedback(null);

    try {
      const res = await fetch(`/api/roblox/group/${groupId}/set-rank`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedProfile.id,
          roleId,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        configured?: boolean;
        roleId?: number;
        roleName?: string;
        roleRank?: number;
        assignedRoleIds?: number[];
        error?: string;
      };

      if (!res.ok || !data.success) {
        setFeedback({
          type: data.configured === false ? 'warning' : 'error',
          message: data.error ?? 'Não foi possível aplicar esta patente no Roblox.',
        });
        return;
      }

      const appliedId = data.roleId ?? roleId;
      const appliedName = data.roleName ?? roleName;
      const appliedRank = data.roleRank ?? roleRank;
      const assignedIds = Array.isArray(data.assignedRoleIds)
        ? data.assignedRoleIds
        : [appliedId];

      setSelectedProfile((prev) => {
        if (!prev || !prev.targetGroup) return prev;
        return {
          ...prev,
          targetGroup: {
            ...prev.targetGroup,
            currentRoleId: appliedId,
            currentRoleIds: assignedIds,
            currentRoleName: appliedName,
            currentRoleRank: appliedRank,
          },
        };
      });
      onMemberRoleChanged(selectedProfile.id, appliedName);
      setFeedback({
        type: 'success',
        message: `@${selectedProfile.name} agora está com o rank ${appliedName}!`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Erro de conexão ao alterar o rank. Tente novamente.',
      });
    } finally {
      setUpdatingRoleId(null);
    }
  }

  const targetGroup = selectedProfile?.targetGroup ?? null;
  const sortedRoles = targetGroup
    ? [...targetGroup.roles]
        .filter((r) => r.rank > 0)
        .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'pt-BR'))
    : [];

  return (
    <div className="w-full max-w-3xl rounded-2xl border border-[#C9A227]/40 bg-[#111C12]/90 backdrop-blur-md p-5 sm:p-7 shadow-[0_24px_56px_rgba(0,0,0,0.6)] eb-animate-fade-up text-left">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#C9A227]/20">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-[0.08em] text-white">
            Dar qualquer rank
          </h2>
          <p className="text-xs text-[#AEBDA9] mt-0.5">
            {selectedProfile
              ? 'Escolha a patente que deseja aplicar no grupo 395546669'
              : 'Selecione um integrante do grupo para definir qualquer patente'}
          </p>
        </div>
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A227]/40 text-xs font-semibold text-[#E8CC6C] hover:bg-[#C9A227]/12 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voltar</span>
        </button>
      </div>

      {/* Feedback notice */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-4 flex items-start gap-2.5 p-3.5 rounded-xl border text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-950/75 border-emerald-400/45 text-emerald-100'
              : feedback.type === 'warning'
                ? 'bg-amber-950/75 border-amber-400/45 text-amber-100'
                : 'bg-red-950/75 border-red-400/45 text-red-100'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle
              className={`h-4 w-4 shrink-0 mt-0.5 ${
                feedback.type === 'warning' ? 'text-amber-300' : 'text-red-300'
              }`}
              aria-hidden="true"
            />
          )}
          <p className="leading-relaxed">{feedback.message}</p>
        </div>
      )}

      {/* Step 1: Pick user */}
      {!selectedProfile && (
        <div className="mt-5 space-y-5">
          <SearchBar
            inputRef={searchInputRef}
            isLoadingProfile={isLoadingProfile}
            onSelectUser={loadMember}
            variant="tactical"
          />

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#C9A227] mb-3">
              Integrantes do grupo
            </p>
            {isLoadingMembers ? (
              <div className="flex items-center justify-center py-8 text-[#C2CEBE] gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin text-[#E8CC6C]" aria-hidden="true" />
                <span>Carregando integrantes...</span>
              </div>
            ) : groupMembers.length === 0 ? (
              <p className="text-sm text-[#AEBDA9] text-center py-6">
                Use a barra de busca acima para encontrar um integrante.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                {groupMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    disabled={isLoadingProfile}
                    onClick={() => loadMember(member.name, member.id)}
                    className="group flex items-center gap-3 p-3 rounded-xl border border-[#C9A227]/25 bg-[#172618]/80 hover:border-[#E8CC6C]/70 hover:bg-[#1E311F] transition-colors text-left cursor-pointer disabled:opacity-60"
                  >
                    <SafeImage
                      src={member.headshotUrl}
                      alt={`Rosto de ${member.displayName}`}
                      fallbackText={member.displayName}
                      className="h-10 w-10 rounded-full object-cover bg-[#243A28] ring-1 ring-[#C9A227]/50 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate group-hover:text-[#E8CC6C] transition-colors">
                        {member.displayName}
                      </p>
                      <p className="text-xs text-[#A9BAA6] truncate">
                        @{member.name}
                        {member.tagline ? ` · ${member.tagline}` : ''}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 2: Select any role */}
      {selectedProfile && targetGroup && (
        <div className="mt-5 space-y-5">
          {/* Selected user header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9A227]/30 bg-[#172618]/85 p-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <SafeImage
                src={selectedProfile.avatar.headshotUrl}
                alt={`Rosto de ${selectedProfile.displayName}`}
                fallbackText={selectedProfile.displayName}
                className="h-12 w-12 rounded-full object-cover bg-[#243A28] ring-2 ring-[#E8CC6C]/70 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-extrabold text-white truncate">
                  {selectedProfile.displayName}
                </p>
                <p className="text-xs text-[#BAC8B6] truncate">
                  @{selectedProfile.name} · Atual:{' '}
                  <span className="font-semibold text-[#E8CC6C]">
                    {targetGroup.currentRoleName}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedProfile(null);
                setFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-xs font-semibold text-[#D6DDD3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trocar usuário</span>
            </button>
          </div>

          {targetGroup.isOwner && (
            <p className="text-xs text-amber-200 bg-amber-950/50 border border-amber-400/35 rounded-xl px-3.5 py-2.5">
              Este usuário é o dono do grupo. O Roblox não permite alterar a patente do criador.
            </p>
          )}

          {/* All group roles grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto pr-1">
            {sortedRoles.map((role) => {
              const isCurrent =
                role.id === targetGroup.currentRoleId ||
                targetGroup.currentRoleIds.includes(role.id);
              const isLocked = targetGroup.isOwner || !role.assignable;
              const isBusy = updatingRoleId === role.id;

              return (
                <button
                  key={role.id}
                  type="button"
                  disabled={isLocked || isCurrent || updatingRoleId !== null}
                  onClick={() => handleAssignRole(role.id, role.name, role.rank)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                    isCurrent
                      ? 'border-[#E8CC6C] bg-[#C9A227]/20 text-[#F6E4A2] cursor-default'
                      : isLocked
                        ? 'border-white/10 bg-black/25 text-[#7B8B78] cursor-not-allowed'
                        : 'border-[#C9A227]/25 bg-[#162417]/80 text-white hover:border-[#E8CC6C] hover:bg-[#213622] cursor-pointer disabled:opacity-60'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold truncate">{role.name}</p>
                    <p className="text-[11px] font-mono opacity-70">Rank {role.rank}</p>
                  </div>
                  {isBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#E8CC6C] shrink-0" aria-hidden="true" />
                  ) : isCurrent ? (
                    <Check className="h-4 w-4 text-[#E8CC6C] shrink-0" aria-hidden="true" />
                  ) : isLocked ? (
                    <Lock className="h-3.5 w-3.5 opacity-60 shrink-0" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
