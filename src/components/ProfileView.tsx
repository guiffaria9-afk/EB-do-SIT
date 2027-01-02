import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Lock,
  X,
} from 'lucide-react';
import type { RobloxProfileData } from '../types/roblox';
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
  const [isUpdating, setIsUpdating] = useState(false);
  const [showUpChoice, setShowUpChoice] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  useEffect(() => {
    setFeedback(null);
    setIsUpdating(false);
    setShowUpChoice(false);
  }, [profile.id]);

  useEffect(() => {
    if (!showUpChoice) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowUpChoice(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showUpChoice]);

  if (!profile.targetGroup) {
    return null;
  }

  const {
    groupId,
    currentRoleName,
    currentRoleRank,
    currentRoleId,
    isOwner,
    canManageRanks,
    roles,
  } = profile.targetGroup;

  const currentRoleMeta = roles.find((r) => r.id === currentRoleId);
  const nonBaseSorted = roles
    .filter((r) => !r.isBase && r.rank > 0)
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'pt-BR'));

  const nextRole = currentRoleMeta?.isBase
    ? (nonBaseSorted.find((r) => r.name.toLowerCase() === 'recruta') ??
      nonBaseSorted.find((r) => r.rank > currentRoleRank) ??
      null)
    : (nonBaseSorted.find((r) => r.rank > currentRoleRank) ?? null);

  const canPromote = Boolean(!isOwner && nextRole && nextRole.assignable && !isUpdating);

  async function handleGiveUp(reason: 'treino' | 'venda') {
    if (!nextRole || isOwner || !nextRole.assignable || isUpdating) return;

    setShowUpChoice(false);
    setIsUpdating(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/roblox/group/${groupId}/set-rank`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: profile.id,
          roleId: nextRole.id,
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
          message:
            data.error ?? 'Não foi possível promover este integrante no Roblox.',
        });
        return;
      }

      const appliedId = data.roleId ?? nextRole.id;
      const appliedName = data.roleName ?? nextRole.name;
      const appliedRank = data.roleRank ?? nextRole.rank;
      const assignedIds = Array.isArray(data.assignedRoleIds)
        ? data.assignedRoleIds
        : [appliedId];

      onRankUpdated(appliedId, appliedName, appliedRank, assignedIds);
      setFeedback({
        type: 'success',
        message: `@${profile.name} promovido para ${appliedName} (${reason === 'venda' ? 'por venda' : 'por treino'})!`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Erro de conexão ao tentar dar UP. Tente novamente.',
      });
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <section
      className="max-w-lg mx-auto rounded-2xl border border-[#C9A227]/35 overflow-hidden shadow-[0_18px_46px_rgba(20,32,22,0.2)]"
      aria-label={`Dar UP em ${profile.displayName}`}
    >
      <div className="relative px-6 py-8 sm:px-8 sm:py-10 bg-gradient-to-b from-[#162318] to-[#1D3020] flex flex-col items-center text-center">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar painel do integrante"
          className="absolute right-4 top-4 p-2 rounded-lg text-[#C2CEBE] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="rounded-full p-1.5 ring-2 ring-[#C9A227]/75 bg-[#0F1811] shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
          <SafeImage
            src={profile.avatar.headshotUrl}
            alt={`Rosto de ${profile.displayName}`}
            fallbackText={profile.displayName}
            className="h-32 w-32 sm:h-36 sm:w-36 rounded-full object-cover bg-[#243A28]"
          />
        </div>

        <h2 className="mt-5 text-xl sm:text-2xl font-extrabold text-white truncate max-w-full">
          {profile.displayName}
        </h2>
        <p className="mt-1 text-sm text-[#C2CEBE] truncate max-w-full">@{profile.name}</p>

        <p className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm sm:text-[15px]">
          <span className="font-semibold text-[#D5DDD2]">{currentRoleName}</span>
          {nextRole && (
            <>
              <span className="font-mono font-bold text-[#C9A227]" aria-hidden="true">
                {'>>'}
              </span>
              <span className="font-bold text-[#E8CC6C]">{nextRole.name}</span>
            </>
          )}
        </p>

        <button
          type="button"
          onClick={() => {
            if (!canPromote) return;
            setShowUpChoice(true);
          }}
          disabled={!canPromote}
          className="mt-6 w-full max-w-xs inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-xl bg-[#C9A227] border border-[#E8CC6C]/60 text-[#142016] text-base font-extrabold tracking-[0.06em] uppercase hover:bg-[#D8B238] hover:-translate-y-0.5 disabled:opacity-55 disabled:hover:translate-y-0 disabled:cursor-not-allowed transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C9A227]/40 shadow-[0_10px_24px_rgba(0,0,0,0.35)] min-h-[52px]"
        >
          {isUpdating ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>Promovendo...</span>
            </>
          ) : isOwner ? (
            <>
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Dono do grupo</span>
            </>
          ) : !nextRole ? (
            <>
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Rank máximo</span>
            </>
          ) : (
            <>
              <ArrowUp className="h-5 w-5" aria-hidden="true" />
              <span>Dar UP</span>
            </>
          )}
        </button>

        {!canManageRanks && !feedback && !isOwner && nextRole && (
          <p className="mt-4 text-xs text-amber-200/90 leading-relaxed max-w-xs">
            Configure <span className="font-mono">ROBLOX_OPEN_CLOUD_API_KEY</span> no servidor para
            aplicar a promoção no Roblox.
          </p>
        )}

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-5 w-full max-w-sm flex items-start gap-2.5 p-3.5 rounded-xl border text-left text-xs sm:text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-950/75 border-emerald-400/40 text-emerald-100'
                : feedback.type === 'warning'
                  ? 'bg-amber-950/75 border-amber-400/40 text-amber-100'
                  : 'bg-red-950/75 border-red-400/40 text-red-100'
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
      </div>

      {showUpChoice && nextRole && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Escolha o tipo de promoção"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowUpChoice(false)}
        >
          <div
            className="relative w-full max-w-xs rounded-2xl border border-[#C9A227]/55 bg-[#121D13] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.75)] eb-animate-fade-up"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowUpChoice(false)}
              aria-label="Fechar"
              className="absolute right-3 top-3 p-1.5 rounded-lg text-[#B5C4B2] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <h3 className="font-display text-base font-extrabold uppercase tracking-[0.08em] text-white text-center pr-4">
              Tipo de promoção
            </h3>
            <div className="eb-gold-rule h-[2px] w-20 mx-auto my-3 opacity-85" aria-hidden="true" />

            <div className="mt-4 flex flex-col gap-3.5">
              <button
                type="button"
                onClick={() => handleGiveUp('treino')}
                className="w-full py-3 px-4 rounded-xl bg-[#E3B92A] text-[#111A12] text-sm font-extrabold hover:bg-[#EEC63A] transition-colors cursor-pointer shadow-[0_8px_20px_rgba(0,0,0,0.35)]"
              >
                Dar UP por treino
              </button>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => handleGiveUp('venda')}
                  className="w-full py-3 px-4 rounded-xl border border-[#C9A227]/65 bg-[#1B2B1D] text-[#F4F6F1] text-sm font-bold hover:border-[#E8CC6C] hover:bg-[#243927] transition-colors cursor-pointer shadow-[0_8px_20px_rgba(0,0,0,0.3)]"
                >
                  Dar UP por venda
                </button>
                <span className="mt-1.5 text-[11px] font-semibold text-red-400 tracking-wide">
                  Somente autorizados
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
