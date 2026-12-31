import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, BadgeCheck, Shield } from 'lucide-react';
import type { FeaturedCreator, RobloxProfileData } from './types/roblox';
import { SearchBar } from './components/SearchBar';
import { ProfileView } from './components/ProfileView';
import { ProfileSkeleton } from './components/ProfileSkeleton';
import { SafeImage } from './components/SafeImage';

const EB_CREST_URL = '/src/assets/images/eb_brasao_emblem_1798684706936.jpg';

export default function App() {
  const [searchQueryLabel, setSearchQueryLabel] = useState('');
  const [profile, setProfile] = useState<RobloxProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<FeaturedCreator[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(true);
  const [crestFailed, setCrestFailed] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const profileSectionRef = useRef<HTMLElement>(null);
  const activeRequestRef = useRef(0);

  const loadGroupMembers = useCallback(async () => {
    try {
      const res = await fetch('/api/roblox/featured');
      if (!res.ok) return;
      const data = (await res.json()) as { creators?: FeaturedCreator[] };
      if (Array.isArray(data.creators)) {
        setGroupMembers(data.creators);
      }
    } catch {
      // Keep quiet if unavailable
    } finally {
      setIsLoadingMembers(false);
    }
  }, []);

  useEffect(() => {
    loadGroupMembers();
  }, [loadGroupMembers]);

  const loadProfile = useCallback(async (query: string, userId?: number) => {
    const cleaned = query.trim().replace(/^@+/, '');
    if (!cleaned && !userId) return;

    const currentRequest = ++activeRequestRef.current;
    setSearchQueryLabel(cleaned);
    setIsLoading(true);
    setErrorMessage(null);

    const endpoint = userId
      ? `/api/roblox/profile-by-id/${userId}`
      : `/api/roblox/profile/${encodeURIComponent(cleaned)}`;

    try {
      const res = await fetch(endpoint);
      const data = (await res.json()) as {
        profile?: RobloxProfileData;
        error?: string;
      };
      if (currentRequest !== activeRequestRef.current) return;

      if (!res.ok || !data.profile) {
        setProfile(null);
        setErrorMessage(
          data.error ??
            `"${cleaned}" não faz parte do grupo Exército Brasileiro do SIT (395546669).`,
        );
        return;
      }

      setProfile(data.profile);
      setSearchQueryLabel(data.profile.name);

      window.requestAnimationFrame(() => {
        profileSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch {
      if (currentRequest !== activeRequestRef.current) return;
      setProfile(null);
      setErrorMessage(
        'Não foi possível se conectar ao servidor agora. Verifique sua conexão e tente novamente.',
      );
    } finally {
      if (currentRequest === activeRequestRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  function handleFocusSearch() {
    searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => searchInputRef.current?.focus(), 180);
  }

  function handleCloseMember() {
    setProfile(null);
    setErrorMessage(null);
    setSearchQueryLabel('');
    handleFocusSearch();
  }

  const handleRankUpdated = useCallback(
    (roleId: number, roleName: string, roleRank: number, assignedRoleIds: number[]) => {
      setProfile((prev) => {
        if (!prev || !prev.targetGroup) return prev;
        const targetId = prev.targetGroup.groupId;
        const updatedUserId = prev.id;
        setGroupMembers((list) =>
          list.map((member) =>
            member.id === updatedUserId ? { ...member, tagline: roleName } : member,
          ),
        );
        return {
          ...prev,
          targetGroup: {
            ...prev.targetGroup,
            currentRoleId: roleId,
            currentRoleIds: assignedRoleIds,
            currentRoleName: roleName,
            currentRoleRank: roleRank,
          },
          groups: prev.groups.map((group) =>
            group.id === targetId ? { ...group, roleName, roleRank } : group,
          ),
        };
      });
    },
    [],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F4EF] text-[#142016]">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-20 bg-[#162318]/95 backdrop-blur-sm border-b border-[#C9A227]/25">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Exército Brasileiro
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#D6DDD3]"
          >
            <a
              href="#inicio"
              className="hover:text-[#E8CC6C] transition-colors whitespace-nowrap shrink-0"
            >
              Pesquisar
            </a>
            <a
              href="#integrantes"
              className="hover:text-[#E8CC6C] transition-colors whitespace-nowrap shrink-0"
            >
              Integrantes
            </a>
          </nav>

          <button
            type="button"
            onClick={handleFocusSearch}
            className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#142016] text-sm font-bold hover:bg-[#D8B238] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8CC6C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#162318] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            Buscar militar
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Military Search Band */}
        <section id="inicio" className="eb-hero-surface relative py-14 sm:py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="flex justify-center mb-5">
              {!crestFailed ? (
                <img
                  src={EB_CREST_URL}
                  alt="Brasão do Exército Brasileiro"
                  referrerPolicy="no-referrer"
                  onError={() => setCrestFailed(true)}
                  className="h-24 w-24 sm:h-28 sm:w-28 object-contain rounded-full ring-2 ring-[#C9A227]/40 bg-[#162318] shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
                />
              ) : (
                <div
                  className="h-24 w-24 rounded-full bg-[#1F3322] ring-2 ring-[#C9A227]/50 flex items-center justify-center"
                  role="img"
                  aria-label="Brasão do Exército Brasileiro"
                >
                  <Shield className="h-11 w-11 text-[#C9A227]" aria-hidden="true" />
                </div>
              )}
            </div>

            <h1 className="text-[clamp(2.1rem,4.6vw,3.5rem)] font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              Exército Brasileiro do SIT
            </h1>

            <div className="eb-gold-rule h-[2px] w-28 mx-auto mt-5 opacity-80" aria-hidden="true" />

            <p className="mt-5 text-base sm:text-lg text-[#D5DDD2] max-w-xl mx-auto leading-relaxed [text-wrap:balance]">
              Busque um integrante do grupo e clique na patente desejada para atualizar o cargo.
            </p>

            <div className="mt-8">
              <SearchBar
                inputRef={searchInputRef}
                initialValue={searchQueryLabel}
                isLoadingProfile={isLoading}
                onSelectUser={loadProfile}
              />
            </div>

            <p className="mt-5 text-xs sm:text-sm text-[#B8C5B4]">
              Grupo oficial <span className="font-mono tabular-nums text-[#E8CC6C]">395546669</span>
              <span className="mx-2.5 text-[#C9A227]/50" aria-hidden="true">
                ·
              </span>
              Exibição exclusiva de integrantes do grupo
            </p>
          </div>
          <div
            className="h-[3px] w-full bg-[#C9A227]/60 absolute bottom-0 left-0 right-0"
            aria-hidden="true"
          />
        </section>

        {/* Active Member Rank Switcher */}
        {(isLoading || errorMessage || profile) && (
          <section
            ref={profileSectionRef}
            className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 scroll-mt-20"
          >
            {isLoading && <ProfileSkeleton />}

            {!isLoading && errorMessage && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-white p-8 text-center max-w-xl mx-auto"
              >
                <AlertCircle className="h-8 w-8 text-red-600 mx-auto mb-3" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#142016]">Integrante não encontrado</h2>
                <p className="mt-1.5 text-sm text-[#4A5A4C]">{errorMessage}</p>
                <button
                  type="button"
                  onClick={handleFocusSearch}
                  className="mt-5 px-5 py-2.5 rounded-lg bg-[#244729] text-white text-sm font-semibold hover:bg-[#1B371F] transition-colors cursor-pointer"
                >
                  Buscar outro integrante
                </button>
              </div>
            )}

            {!isLoading && !errorMessage && profile && (
              <ProfileView
                profile={profile}
                onClose={handleCloseMember}
                onRankUpdated={handleRankUpdated}
              />
            )}
          </section>
        )}

        {/* Live Group Roster */}
        <section
          id="integrantes"
          className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 scroll-mt-20"
        >
          <div className="pb-3 border-b border-[#D5DBC9] flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#142016]">Integrantes do grupo</h2>
              <p className="text-sm text-[#5B6B5D] mt-0.5">
                Clique em um integrante para abrir a troca de patente
              </p>
            </div>
            {groupMembers.length > 0 && (
              <span className="font-mono tabular-nums text-xs text-[#5B6B5D] whitespace-nowrap shrink-0">
                {groupMembers.length}{' '}
                {groupMembers.length === 1 ? 'integrante' : 'integrantes'}
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {isLoadingMembers
              ? [0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-[88px] rounded-xl border border-[#D5DBC9] bg-white p-4 flex items-center gap-3.5 animate-pulse"
                  >
                    <div className="h-12 w-12 rounded-full bg-[#ECEFE8] shrink-0" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-28 rounded bg-[#DCE1D4]" />
                      <div className="h-3 w-20 rounded bg-[#ECEFE8]" />
                    </div>
                  </div>
                ))
              : groupMembers.length === 0
                ? (
                  <p className="text-sm text-[#5B6B5D] col-span-full">
                    Nenhum integrante carregado no momento. Use a barra de pesquisa acima.
                  </p>
                )
                : groupMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => loadProfile(member.name, member.id)}
                    className="group rounded-xl border border-[#D5DBC9] bg-white p-4 flex items-center gap-3.5 text-left hover:border-[#244729]/60 hover:bg-[#F7FAF5] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
                  >
                    <SafeImage
                      src={member.headshotUrl}
                      alt={`Foto de ${member.displayName}`}
                      fallbackText={member.displayName}
                      className="h-12 w-12 rounded-full object-cover bg-[#ECEFE8] shrink-0 ring-2 ring-[#ECEFE8] group-hover:ring-[#C9A227]/50"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-sm text-[#142016] truncate group-hover:text-[#244729] transition-colors">
                          {member.displayName}
                        </span>
                        {member.hasVerifiedBadge && (
                          <BadgeCheck
                            className="h-4 w-4 text-[#244729] shrink-0"
                            aria-label="Conta verificada"
                          />
                        )}
                      </div>
                      <p className="text-xs text-[#5B6B5D] truncate">@{member.name}</p>
                      <p className="mt-0.5 text-xs font-medium text-[#244729] truncate">
                        {member.tagline}
                      </p>
                    </div>
                  </button>
                ))}
          </div>
        </section>
      </main>

      <footer className="bg-[#162318] border-t border-[#C9A227]/30 text-[#C2CEBE]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
          <span>Exército Brasileiro do SIT · Grupo oficial 395546669</span>
          <span>Integrado ao Roblox</span>
        </div>
      </footer>
    </div>
  );
}
