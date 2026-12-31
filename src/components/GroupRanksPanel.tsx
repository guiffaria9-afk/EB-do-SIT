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
import { SafeImage } from './SafeImage';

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
    <div className="space-y-6">
      {/* Group Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="flex items-center gap-4 min-w-0">
          <SafeImage
            src={targetGroup.groupIconUrl}
            alt={`Ícone do grupo ${targetGroup.groupName}`}
            fallbackText={targetGroup.groupName}
            className="h-14 w-14 rounded-xl object-cover bg-slate-100 shrink-0"
          />
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-slate-900 truncate">
              {targetGroup.groupName}
            </h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
              <span>
                Patente atual:{' '}
                <strong className="font-semibold text-slate-900">
                  {targetGroup.currentRoleName}
                </strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                Rank {targetGroup.currentRoleRank}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                Grupo {targetGroup.groupId}
              </span>
            </p>
          </div>
        </div>

        <a
          href={robloxGroupUrl(targetGroup.groupId)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
        >
          <span>Abrir grupo</span>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      {/* Configuration Notice */}
      {!targetGroup.canManageRanks && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200/80 text-sm text-amber-900">
          <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Alteração real aguardando chave Open Cloud do Roblox</p>
            <p className="text-amber-800 leading-relaxed">
              Adicione <span className="font-mono text-xs font-semibold">ROBLOX_OPEN_CLOUD_API_KEY</span>{' '}
              nos Secrets com permissões <span className="font-mono text-xs">group:read</span>,{' '}
              <span className="font-mono text-xs">group:write</span>,{' '}
              <span className="font-mono text-xs">group.membership:read</span> e{' '}
              <span className="font-mono text-xs">group.membership:write</span>.
            </p>
          </div>
        </div>
      )}

      {/* Multiple Accumulated Roles Hint */}
      {hasMultipleRoles && !targetGroup.isOwner && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-sm text-[#1E3A8A]">
          <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Este jogador está com <strong>{activeRoleIds.length} patentes</strong> atribuídas ao
            mesmo tempo. Ao clicar em qualquer patente abaixo, o site remove automaticamente as
            outras e deixa apenas a escolhida.
          </p>
        </div>
      )}

      {targetGroup.isOwner && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
          <Lock className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Este jogador é o criador do grupo. O Roblox não permite alterar a patente do dono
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

      {/* All Group Ranks List */}
      <div>
        <div className="flex items-center justify-between gap-4 mb-3">
          <p className="text-sm font-medium text-slate-600">
            Clique em uma patente abaixo para definir o cargo de @{username}:
          </p>
          <span className="font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
            {visibleRoles.length} patentes
          </span>
        </div>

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
                className={`group flex items-center justify-between gap-3 p-4 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] min-h-[72px] ${
                  isAssigned
                    ? isOnlyCurrent
                      ? 'border-[#2563EB] bg-[#EFF6FF] cursor-default'
                      : 'border-[#2563EB]/70 bg-[#EFF6FF]/60 hover:bg-[#EFF6FF] cursor-pointer'
                    : isUpdatingThis
                      ? 'border-[#2563EB] bg-[#EFF6FF] cursor-wait'
                      : isLocked
                        ? 'border-slate-200 bg-slate-50/70 text-slate-500 cursor-not-allowed'
                        : 'border-slate-200 bg-white hover:border-[#2563EB]/60 hover:bg-[#F8FAFF] cursor-pointer disabled:opacity-60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono tabular-nums text-xs font-semibold ${
                        isAssigned ? 'text-[#2563EB]' : 'text-slate-400'
                      }`}
                    >
                      Rank {role.rank}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-400">
                      {formatCount(role.memberCount)}{' '}
                      {role.memberCount === 1 ? 'membro' : 'membros'}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-sm font-semibold truncate ${
                      isAssigned
                        ? 'text-[#1D4ED8]'
                        : isLocked
                          ? 'text-slate-500'
                          : 'text-slate-900 group-hover:text-[#2563EB]'
                    }`}
                  >
                    {role.name}
                  </p>
                </div>

                <div className="shrink-0 text-xs font-semibold">
                  {isUpdatingThis ? (
                    <Loader2
                      className="h-4 w-4 animate-spin text-[#2563EB]"
                      aria-label="Aplicando patente"
                    />
                  ) : isOnlyCurrent ? (
                    <span className="inline-flex items-center gap-1 text-[#2563EB] whitespace-nowrap">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Atual</span>
                    </span>
                  ) : isAssigned && !isLocked ? (
                    <span className="text-[#2563EB] whitespace-nowrap">Deixar só esta</span>
                  ) : !role.assignable ? (
                    <Lock className="h-4 w-4 text-slate-400" aria-label="Patente fixa" />
                  ) : (
                    <span className="text-slate-400 group-hover:text-[#2563EB] transition-colors whitespace-nowrap">
                      Aplicar
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
