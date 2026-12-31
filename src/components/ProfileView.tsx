import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  Gamepad2,
  History,
  ShieldAlert,
  Shirt,
  Users,
} from 'lucide-react';
import type { RobloxProfileData } from '../types/roblox';
import {
  formatAccountAge,
  formatCompactCount,
  formatCount,
  formatDateBR,
  robloxCatalogUrl,
  robloxGameUrl,
  robloxGroupUrl,
  robloxProfileUrl,
  translateAssetType,
} from '../utils/format';
import { GroupRanksPanel } from './GroupRanksPanel';
import { SafeImage } from './SafeImage';

type ProfileTab = 'overview' | 'avatar' | 'experiences' | 'groups' | 'ranks';
type AvatarViewMode = 'full' | 'headshot';

interface ProfileViewProps {
  profile: RobloxProfileData;
  onRankUpdated: (
    roleId: number,
    roleName: string,
    roleRank: number,
    assignedRoleIds: number[],
  ) => void;
}

export function ProfileView({ profile, onRankUpdated }: ProfileViewProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [avatarMode, setAvatarMode] = useState<AvatarViewMode>('full');
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    setActiveTab('overview');
    setAvatarMode('full');
    setCopiedId(false);
  }, [profile.id]);

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(String(profile.id));
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  const displayedAvatarUrl =
    avatarMode === 'full'
      ? profile.avatar.avatarUrl ?? profile.avatar.headshotUrl
      : profile.avatar.headshotUrl ?? profile.avatar.avatarUrl;

  const accountAgeLabel = formatAccountAge(profile.created);

  const visibleTargetRoleCount = profile.targetGroup
    ? profile.targetGroup.roles.filter((r) => !r.isBase).length
    : 0;

  const tabs: Array<{ id: ProfileTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Visão geral' },
    { id: 'avatar', label: 'Avatar', count: profile.avatar.assets.length },
    { id: 'experiences', label: 'Experiências', count: profile.experiencesTotal },
    { id: 'groups', label: 'Grupos', count: profile.groupsTotal },
    ...(profile.targetGroup
      ? [{ id: 'ranks' as const, label: 'Patentes [EB]', count: visibleTargetRoleCount }]
      : []),
  ];

  return (
    <article
      className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
      aria-label={`Perfil de ${profile.displayName}`}
    >
      {/* Identity & Avatar Header */}
      <div className="p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 items-start">
          {/* Avatar Showcase Column */}
          <div className="w-full max-w-[260px] mx-auto lg:mx-0">
            <div className="avatar-checker-backdrop aspect-square w-full rounded-xl overflow-hidden flex items-center justify-center border border-slate-200/80">
              <SafeImage
                src={displayedAvatarUrl}
                alt={`Avatar de ${profile.displayName} (${avatarMode === 'full' ? 'corpo inteiro' : 'rosto'})`}
                fallbackText={profile.displayName}
                className={
                  avatarMode === 'full'
                    ? 'w-full h-full object-contain p-2 transition-transform duration-200'
                    : 'w-full h-full object-cover transition-transform duration-200'
                }
              />
            </div>

            <div
              className="mt-3 grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100"
              role="group"
              aria-label="Visualização do avatar"
            >
              <button
                type="button"
                onClick={() => setAvatarMode('full')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  avatarMode === 'full'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Corpo inteiro
              </button>
              <button
                type="button"
                onClick={() => setAvatarMode('headshot')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  avatarMode === 'headshot'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rosto
              </button>
            </div>
          </div>

          {/* Profile Info Column */}
          <div className="min-w-0 flex flex-col">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-5">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 break-words">
                    {profile.displayName}
                  </h2>
                  {profile.hasVerifiedBadge && (
                    <span
                      className="inline-flex items-center gap-1 text-sm font-medium text-[#2563EB]"
                      title="Conta verificada no Roblox"
                    >
                      <BadgeCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Verificado</span>
                    </span>
                  )}
                </div>

                <p className="mt-1 text-base text-slate-500 font-medium break-all">
                  @{profile.name}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600">
                  <span className="font-mono tabular-nums text-slate-700">ID {profile.id}</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    Criada em{' '}
                    <span className="font-mono tabular-nums text-slate-800">
                      {formatDateBR(profile.created)}
                    </span>
                  </span>
                  {accountAgeLabel && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span>{accountAgeLabel}</span>
                    </>
                  )}
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>Avatar {profile.avatar.playerAvatarType}</span>
                  {profile.isBanned && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Conta suspensa</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <a
                  href={robloxProfileUrl(profile.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
                >
                  <span>Abrir no Roblox</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                >
                  {copiedId ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span>ID copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copiar ID</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 4-column Hairline Stat Strip */}
            <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 border-t border-b border-slate-200 divide-x divide-slate-200">
              <div className="py-5 pr-4">
                <dt className="text-xs font-medium text-slate-500">Amigos</dt>
                <dd
                  className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900"
                  title={formatCount(profile.counts.friends)}
                >
                  {formatCompactCount(profile.counts.friends)}
                </dd>
              </div>
              <div className="py-5 pl-4 sm:px-4">
                <dt className="text-xs font-medium text-slate-500">Seguidores</dt>
                <dd
                  className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900"
                  title={formatCount(profile.counts.followers)}
                >
                  {formatCompactCount(profile.counts.followers)}
                </dd>
              </div>
              <div className="py-5 pr-4 sm:px-4 border-t sm:border-t-0 border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Seguindo</dt>
                <dd
                  className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900"
                  title={formatCount(profile.counts.followings)}
                >
                  {formatCompactCount(profile.counts.followings)}
                </dd>
              </div>
              <div className="py-5 pl-4 border-t sm:border-t-0 border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Grupos</dt>
                <dd className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                  {formatCount(profile.groupsTotal)}
                </dd>
              </div>
            </dl>

            {/* Bio / Description */}
            {profile.description ? (
              <div className="mt-6">
                <h3 className="text-xs font-semibold text-slate-500">Sobre</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-700 whitespace-pre-line max-w-[68ch]">
                  {profile.description}
                </p>
              </div>
            ) : (
              <p className="mt-6 text-sm text-slate-500">
                Nenhuma biografia pública exibida para esta conta pela API do Roblox.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Tab Navigation Bar */}
      <div className="border-t border-b border-slate-200 bg-slate-50/70 px-6 sm:px-8 lg:px-10">
        <div
          className="flex items-center gap-1 overflow-x-auto py-2 -mx-1 px-1"
          role="tablist"
          aria-label="Seções do perfil"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                  isActive
                    ? 'bg-white text-[#2563EB] shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      isActive ? 'text-[#2563EB]/80' : 'text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Area */}
      <div className="p-6 sm:p-8 lg:p-10">
        {activeTab === 'overview' && (
          <div className="space-y-10">
            {/* Previous Usernames */}
            {profile.usernameHistory.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-slate-900">Nomes anteriores</h3>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {profile.usernameHistory.map((oldName, idx) => (
                    <span key={`${oldName}-${idx}`}>
                      <span className="font-medium text-slate-800">@{oldName}</span>
                      {idx < profile.usernameHistory.length - 1 && (
                        <span className="mx-2 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                      )}
                    </span>
                  ))}
                </p>
              </section>
            )}

            {/* Quick Avatar Items Preview */}
            <section>
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">
                  Itens equipados no avatar
                </h3>
                {profile.avatar.assets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('avatar')}
                    className="text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Ver todos ({profile.avatar.assets.length})
                  </button>
                )}
              </div>

              {profile.avatar.assets.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  Este perfil não possui acessórios públicos listados no momento.
                </p>
              ) : (
                <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                  {profile.avatar.assets.slice(0, 6).map((asset) => (
                    <a
                      key={asset.id}
                      href={robloxCatalogUrl(asset.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xl"
                    >
                      <div className="aspect-square rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center group-hover:bg-slate-100 transition-colors">
                        <SafeImage
                          src={asset.imageUrl}
                          alt={asset.name}
                          fallbackText={asset.name}
                          className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                      <p className="mt-2 text-xs font-semibold text-slate-900 line-clamp-1 group-hover:text-[#2563EB] transition-colors">
                        {asset.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {translateAssetType(asset.assetType)}
                      </p>
                    </a>
                  ))}
                </div>
              )}
            </section>

            {/* Quick Experiences Preview */}
            {profile.experiences.length > 0 && (
              <section>
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                  <h3 className="text-base font-semibold text-slate-900">
                    Experiências criadas
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('experiences')}
                    className="text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Ver todas ({profile.experiencesTotal})
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6">
                  {profile.experiences.slice(0, 3).map((game) => (
                    <ExperienceRow key={game.id} game={game} />
                  ))}
                </div>
              </section>
            )}

            {/* Quick Groups Preview */}
            {profile.groups.length > 0 && (
              <section>
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                  <h3 className="text-base font-semibold text-slate-900">Grupos em destaque</h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('groups')}
                    className="text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Ver todos ({profile.groupsTotal})
                  </button>
                </div>

                <div className="mt-2 divide-y divide-slate-100">
                  {profile.groups.slice(0, 4).map((group) => (
                    <GroupListItem key={group.id} group={group} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'avatar' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Visual e acessórios</h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  Tipo de corpo {profile.avatar.playerAvatarType}
                  {profile.avatar.assets.length > 0 &&
                    ` · ${profile.avatar.assets.length} itens equipados`}
                </p>
              </div>
              {profile.avatar.scales && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                  <span>Altura {profile.avatar.scales.height.toFixed(2)}</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>Largura {profile.avatar.scales.width.toFixed(2)}</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>Cabeça {profile.avatar.scales.head.toFixed(2)}</span>
                </div>
              )}
            </div>

            {profile.avatar.assets.length === 0 ? (
              <div className="py-12 text-center">
                <Shirt className="h-8 w-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-700">
                  Nenhum item equipado encontrado
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  O usuário pode estar usando o avatar padrão ou sem acessórios públicos.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                {profile.avatar.assets.map((asset) => (
                  <a
                    key={asset.id}
                    href={robloxCatalogUrl(asset.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xl"
                  >
                    <div className="aspect-square rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center group-hover:bg-slate-100 transition-colors">
                      <SafeImage
                        src={asset.imageUrl}
                        alt={asset.name}
                        fallbackText={asset.name}
                        className="w-full h-full object-contain p-2.5 group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-slate-900 line-clamp-2 leading-snug group-hover:text-[#2563EB] transition-colors">
                      {asset.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {translateAssetType(asset.assetType)}
                    </p>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'experiences' && (
          <div>
            <div className="pb-4 border-b border-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">Experiências públicas</h3>
              <p className="text-sm text-slate-500 mt-0.5">
                Jogos e lugares criados diretamente por @{profile.name}
              </p>
            </div>

            {profile.experiences.length === 0 ? (
              <div className="py-12 text-center">
                <Gamepad2 className="h-8 w-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-700">
                  Nenhuma experiência pública encontrada
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Este perfil não possui jogos públicos disponíveis no momento.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {profile.experiences.map((game) => (
                  <ExperienceRow key={game.id} game={game} showDescription />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'groups' && (
          <div>
            <div className="pb-4 border-b border-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">Grupos e comunidades</h3>
              <p className="text-sm text-slate-500 mt-0.5">
                {profile.groupsTotal === 0
                  ? 'Nenhum grupo público encontrado'
                  : `Mostrando ${profile.groups.length} de ${profile.groupsTotal} grupos`}
              </p>
            </div>

            {profile.groups.length === 0 ? (
              <div className="py-12 text-center">
                <Users className="h-8 w-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-700">Nenhum grupo encontrado</p>
                <p className="text-xs text-slate-500 mt-1">
                  Este usuário não participa de comunidades públicas no Roblox.
                </p>
              </div>
            ) : (
              <div className="mt-2 divide-y divide-slate-100">
                {profile.groups.map((group) => (
                  <GroupListItem key={group.id} group={group} />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'ranks' && profile.targetGroup && (
          <GroupRanksPanel
            userId={profile.id}
            username={profile.name}
            targetGroup={profile.targetGroup}
            onRankUpdated={onRankUpdated}
          />
        )}
      </div>
    </article>
  );
}

function ExperienceRow({
  game,
  showDescription = false,
}: {
  game: RobloxProfileData['experiences'][number];
  showDescription?: boolean;
}) {
  const href = game.rootPlaceId ? robloxGameUrl(game.rootPlaceId) : null;

  const content = (
    <div className="flex items-start gap-4 group">
      <div className="h-20 w-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">
        <SafeImage
          src={game.iconUrl}
          alt={`Ícone de ${game.name}`}
          fallbackText={game.name}
          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
        />
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="font-semibold text-[15px] text-slate-900 line-clamp-1 group-hover:text-[#2563EB] transition-colors">
          {game.name}
        </h4>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
          <span className="font-mono tabular-nums text-slate-700">
            {formatCompactCount(game.visits)} visitas
          </span>
          {game.playing > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-700 font-medium">
                {formatCompactCount(game.playing)} jogando
              </span>
            </>
          )}
          {game.favoritedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatCompactCount(game.favoritedCount)} favs
              </span>
            </>
          )}
        </div>
        {showDescription && game.description && game.description !== '[ Content Deleted ]' && (
          <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
            {game.description}
          </p>
        )}
        {game.updated && (
          <p className="mt-1.5 text-[11px] text-slate-400">
            Atualizado em {formatDateBR(game.updated)}
          </p>
        )}
      </div>
    </div>
  );

  if (!href) {
    return <div className="py-1">{content}</div>;
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="block py-1 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
    >
      {content}
    </a>
  );
}

function GroupListItem({ group }: { group: RobloxProfileData['groups'][number] }) {
  return (
    <a
      href={robloxGroupUrl(group.id)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-4 py-4 group hover:bg-slate-50/80 -mx-2 px-2 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
    >
      <SafeImage
        src={group.iconUrl}
        alt={`Ícone do grupo ${group.name}`}
        fallbackText={group.name}
        className="h-12 w-12 rounded-xl object-cover bg-slate-100 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-[15px] text-slate-900 truncate group-hover:text-[#2563EB] transition-colors">
            {group.name}
          </span>
          {group.isOwner && (
            <span className="text-xs font-medium text-[#2563EB] whitespace-nowrap shrink-0">
              Dono
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
          <span className="truncate">{group.roleName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums whitespace-nowrap">
            {formatCompactCount(group.memberCount)} membros
          </span>
        </div>
      </div>
      <ExternalLink
        className="h-4 w-4 text-slate-300 group-hover:text-[#2563EB] transition-colors shrink-0"
        aria-hidden="true"
      />
    </a>
  );
}
