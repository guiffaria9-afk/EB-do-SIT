import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Lock,
} from 'lucide-react';
import type { TargetGroupMembership, TargetGroupRole } from '../types/roblox';
import { formatCount, robloxGroupUrl } from '../utils/format';

interface GroupRanksPanelProps {
  userId: number;
  username: string;
  targetGroup: TargetGroupMembership;
  onRankUpdated: (
    roleId: number,
    roleName: string,
    roleRank: number,
    assignedRoleIds: number[],
  ) => void;
}

export function GroupRanksPanel({
  userId,
  username,
  targetGroup,
  onRankUpdated,
}: GroupRanksPanelProps) {
  const [updatingRoleId, setUpdatingRoleId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const visibleRoles = targetGroup.roles.filter((r) => !r.isBase);
  const activeRoleIds =
    targetGroup.currentRoleIds.length > 0
      ? targetGroup.currentRoleIds
      : targetGroup.currentRoleId
        ? [targetGroup.currentRoleId]
        : [];
  const hasMultipleRoles = activeRoleIds.length > 1;

  async function handleSelectRank(role: TargetGroupRole) {
    if (updatingRoleId !== null) return;
    if (targetGroup.isOwner || !role.assignable) return;
    const isOnlyCurrent =
      activeRoleIds.length === 1 && activeRoleIds[0] === role.id;
    if (isOnlyCurrent) return;

    setUpdatingRoleId(role.id);
    setFeedback(null);

    try {
      const res = await fetch(`/api/roblox/group/${targetGroup.groupId}/set-rank`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          roleId: role.id,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        configured?: boolean;
        roleId?: number;
        roleName?: string;
        roleRank?: number;
        removedCount?: number;
        assignedRoleIds?: number[];
        error?: string;
      };

      if (!res.ok || !data.success) {
        setFeedback({
          type: data.configured === false ? 'warning' : 'error',
          message:
            data.error ?? 'Não foi possível alterar a patente deste jogador no Roblox.',
        });
        return;
      }

      const nextRoleId = data.roleId ?? role.id;
      const nextRoleName = data.roleName ?? role.name;
      const nextRoleRank = data.roleRank ?? role.rank;
      const nextAssignedIds = Array.isArray(data.assignedRoleIds)
        ? data.assignedRoleIds
        : [nextRoleId];

      onRankUpdated(nextRoleId, nextRoleName, nextRoleRank, nextAssignedIds);
      const cleanedMsg =
        data.removedCount && data.removedCount > 0
          ? ` (${data.removedCount} ${data.removedCount === 1 ? 'patente antiga removida' : 'patentes antigas removidas'})`
          : '';
      setFeedback({
        type: 'success',
        message: `@${username} agora está na patente ${nextRoleName} (Rank ${nextRoleRank})${cleanedMsg}.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Erro de conexão ao tentar alterar a patente. Tente novamente.',
      });
    } finally {
      setUpdatingRoleId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Current Rank Summary Line */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#DCE1D4]">
        <p className="text-sm text-[#4A5A4C]">
          Patente atual:{' '}
          <strong className="font-semibold text-[#142016]">
            {targetGroup.currentRoleName}
          </strong>
          <span className="mx-2 text-[#CBD2C4]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-xs text-[#5B6B5D]">
            Rank {targetGroup.currentRoleRank}
          </span>
          <span className="mx-2 text-[#CBD2C4]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-xs text-[#5B6B5D]">
            {visibleRoles.length} patentes
          </span>
        </p>

        <a
          href={robloxGroupUrl(targetGroup.groupId)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#244729] hover:text-[#162D19] transition-colors whitespace-nowrap shrink-0"
        >
          <span>Abrir grupo</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Configuration Notice */}
      {!targetGroup.canManageRanks && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200/80 text-sm text-amber-900">
          <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-amber-800 leading-relaxed">
            Para alterar patentes no Roblox, adicione{' '}
            <span className="font-mono text-xs font-semibold">ROBLOX_OPEN_CLOUD_API_KEY</span> nos
            Secrets do servidor.
          </p>
        </div>
      )}

      {/* Multiple Accumulated Roles Hint */}
      {hasMultipleRoles && !targetGroup.isOwner && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#EEF3EA] border border-[#C7D3BF] text-sm text-[#1E3521]">
          <Info className="h-4 w-4 text-[#244729] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Este integrante está com <strong>{activeRoleIds.length} patentes</strong> atribuídas ao
            mesmo tempo. Ao clicar em qualquer patente abaixo, o site remove automaticamente as
            outras e deixa apenas a escolhida.
          </p>
        </div>
      )}

      {targetGroup.isOwner && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#F4F6F1] border border-[#D5DBC9] text-sm text-[#3F4E41]">
          <Lock className="h-4 w-4 text-[#5B6B5D] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Este integrante é o criador do grupo. O Roblox não permite alterar a patente do dono
            pela API.
          </p>
        </div>
      )}

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                feedback.type === 'warning' ? 'text-amber-600' : 'text-red-600'
              }`}
              aria-hidden="true"
            />
          )}
          <p className="font-medium leading-relaxed">{feedback.message}</p>
        </div>
      )}

      {/* Ranks Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visibleRoles.map((role) => {
          const isAssigned = activeRoleIds.includes(role.id);
          const isOnlyCurrent = isAssigned && activeRoleIds.length === 1;
          const isLocked = !role.assignable || targetGroup.isOwner;
          const isUpdatingThis = updatingRoleId === role.id;
          const isDisabled = isOnlyCurrent || isLocked || updatingRoleId !== null;

          return (
            <button
              key={role.id}
              type="button"
              disabled={isDisabled}
              onClick={() => handleSelectRank(role)}
              className={`group flex items-center justify-between gap-3 p-4 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] min-h-[72px] ${
                isAssigned
                  ? isOnlyCurrent
                    ? 'border-[#244729] bg-[#EDF2EA] cursor-default'
                    : 'border-[#244729]/65 bg-[#EEF3EA]/70 hover:bg-[#E6EDE1] cursor-pointer'
                  : isUpdatingThis
                    ? 'border-[#C9A227] bg-[#FBF7E8] cursor-wait'
                    : isLocked
                      ? 'border-[#DCE1D4] bg-[#F6F8F4] text-[#6B7A6D] cursor-not-allowed'
                      : 'border-[#D5DBC9] bg-white hover:border-[#244729]/60 hover:bg-[#F5F8F2] cursor-pointer disabled:opacity-60'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono tabular-nums text-xs font-semibold ${
                      isAssigned ? 'text-[#244729]' : 'text-[#7B8A7D]'
                    }`}
                  >
                    Rank {role.rank}
                  </span>
                  <span className="text-[#CBD2C4]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-xs text-[#7B8A7D]">
                    {formatCount(role.memberCount)}{' '}
                    {role.memberCount === 1 ? 'membro' : 'membros'}
                  </span>
                </div>
                <p
                  className={`mt-1 text-sm font-semibold truncate ${
                    isAssigned
                      ? 'text-[#162D19]'
                      : isLocked
                        ? 'text-[#6B7A6D]'
                        : 'text-[#142016] group-hover:text-[#244729]'
                  }`}
                >
                  {role.name}
                </p>
              </div>

              <div className="shrink-0 text-xs font-semibold">
                {isUpdatingThis ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-[#B58F1F]"
                    aria-label="Aplicando patente"
                  />
                ) : isOnlyCurrent ? (
                  <span className="inline-flex items-center gap-1 text-[#244729] whitespace-nowrap">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Atual</span>
                  </span>
                ) : isAssigned && !isLocked ? (
                  <span className="text-[#244729] whitespace-nowrap">Deixar só esta</span>
                ) : !role.assignable ? (
                  <Lock className="h-4 w-4 text-[#7B8A7D]" aria-label="Patente fixa" />
                ) : (
                  <span className="text-[#6B7A6D] group-hover:text-[#244729] transition-colors whitespace-nowrap">
                    Aplicar
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
