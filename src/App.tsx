import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, BadgeCheck, Clock, Trash2 } from 'lucide-react';
import type {
  FeaturedCreator,
  RecentProfileEntry,
  RobloxProfileData,
} from './types/roblox';
import { SearchBar } from './components/SearchBar';
import { ProfileView } from './components/ProfileView';
import { ProfileSkeleton } from './components/ProfileSkeleton';
import { SafeImage } from './components/SafeImage';
import {
  clearRecentProfiles,
  formatDateBR,
  readRecentProfiles,
  saveRecentProfile,
} from './utils/format';

const QUICK_SUGGESTIONS = ['Roblox', 'builderman', 'Shedletsky', 'stickmasterluke', 'KreekCraft'];

export default function App() {
  const [searchQueryLabel, setSearchQueryLabel] = useState('');
  const [profile, setProfile] = useState<RobloxProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recentProfiles, setRecentProfiles] = useState<RecentProfileEntry[]>(() =>
    readRecentProfiles(),
  );
  const [featuredCreators, setFeaturedCreators] = useState<FeaturedCreator[]>([]);
  const [isLoadingFeatured, setIsLoadingFeatured] = useState(true);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const profileSectionRef = useRef<HTMLElement>(null);
  const activeRequestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    async function loadFeatured() {
      try {
        const res = await fetch('/api/roblox/featured');
        if (!res.ok) return;
        const data = (await res.json()) as { creators?: FeaturedCreator[] };
        if (!cancelled && Array.isArray(data.creators)) {
          setFeaturedCreators(data.creators);
        }
      } catch {
        // Keep featured section quiet if unavailable
      } finally {
        if (!cancelled) {
          setIsLoadingFeatured(false);
        }
      }
    }
    loadFeatured();
    return () => {
      cancelled = true;
    };
  }, []);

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
        setErrorMessage(data.error ?? `Não encontramos nenhum perfil para "${cleaned}".`);
        return;
      }

      setProfile(data.profile);
      setSearchQueryLabel(data.profile.name);
      setRecentProfiles(saveRecentProfile(data.profile));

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

  function handleClearHistory() {
    clearRecentProfiles();
    setRecentProfiles([]);
  }

  const handleRankUpdated = useCallback(
    (roleId: number, roleName: string, roleRank: number, assignedRoleIds: number[]) => {
      setProfile((prev) => {
        if (!prev || !prev.targetGroup) return prev;
        const targetId = prev.targetGroup.groupId;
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
            group.id === targetId
              ? { ...group, roleName, roleRank }
              : group,
          ),
        };
      });
    },
    [],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#0F172A]">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            BloxBusca
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#inicio"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Pesquisar
            </a>
            <a
              href="#recentes"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Recentes
            </a>
            <a
              href="#destaques"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Destaques
            </a>
          </nav>

          <button
            type="button"
            onClick={handleFocusSearch}
            className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            Buscar nick
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Search Band */}
        <section
          id="inicio"
          className="hero-grid-surface border-b border-slate-200 bg-white/60 py-14 sm:py-20"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-[clamp(2.1rem,4.5vw,3.4rem)] font-extrabold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
              Encontre qualquer perfil do Roblox
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-xl mx-auto leading-relaxed [text-wrap:balance]">
              Digite o nome de usuário ou ID para consultar avatar, estatísticas, itens equipados,
              experiências e grupos em segundos.
            </p>

            <div className="mt-8">
              <SearchBar
                inputRef={searchInputRef}
                initialValue={searchQueryLabel}
                isLoadingProfile={isLoading}
                onSelectUser={loadProfile}
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm text-slate-500">
              <span>Testar com:</span>
              {QUICK_SUGGESTIONS.map((name, idx) => (
                <span key={name} className="inline-flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => loadProfile(name)}
                    className="font-medium text-slate-700 hover:text-[#2563EB] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {name}
                  </button>
                  {idx < QUICK_SUGGESTIONS.length - 1 && (
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Active Profile Stage */}
        {(isLoading || errorMessage || profile) && (
          <section
            ref={profileSectionRef}
            className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 scroll-mt-20"
          >
            {isLoading && <ProfileSkeleton />}

            {!isLoading && errorMessage && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-white p-8 text-center max-w-xl mx-auto"
              >
                <AlertCircle className="h-8 w-8 text-red-600 mx-auto mb-3" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-slate-900">Perfil não encontrado</h2>
                <p className="mt-1.5 text-sm text-slate-600">{errorMessage}</p>
                <button
                  type="button"
                  onClick={handleFocusSearch}
                  className="mt-5 px-5 py-2.5 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Tentar outro nick
                </button>
              </div>
            )}

            {!isLoading && !errorMessage && profile && (
              <ProfileView profile={profile} onRankUpdated={handleRankUpdated} />
            )}
          </section>
        )}

        {/* Recent Searches */}
        <section
          id="recentes"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 scroll-mt-20"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900">Buscas recentes</h2>
            </div>
            {recentProfiles.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Limpar histórico</span>
              </button>
            )}
          </div>

          {recentProfiles.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              Os perfis que você pesquisar aparecerão aqui para acesso rápido no seu navegador.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentProfiles.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => loadProfile(item.name, item.id)}
                  className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-200 bg-white hover:border-[#2563EB]/50 hover:bg-[#F8FAFF] text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <SafeImage
                    src={item.headshotUrl}
                    alt={`Avatar de ${item.displayName}`}
                    fallbackText={item.displayName}
                    className="h-12 w-12 rounded-full object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {item.displayName}
                      </span>
                      {item.hasVerifiedBadge && (
                        <BadgeCheck
                          className="h-4 w-4 text-[#2563EB] shrink-0"
                          aria-label="Conta verificada"
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      @{item.name} · {formatDateBR(item.viewedAt)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Featured Creators */}
        <section
          id="destaques"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 scroll-mt-20"
        >
          <div className="pb-3 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Perfis populares</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Clique em qualquer conta abaixo para carregar os dados reais na hora
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {isLoadingFeatured
              ? [0, 1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-[156px] rounded-xl border border-slate-200 bg-white p-4 flex flex-col items-center justify-center gap-2.5 animate-pulse"
                  >
                    <div className="h-14 w-14 rounded-full bg-slate-100" />
                    <div className="h-4 w-24 rounded bg-slate-200/80" />
                    <div className="h-3 w-20 rounded bg-slate-100" />
                  </div>
                ))
              : featuredCreators.map((creator) => (
                  <button
                    key={creator.id}
                    type="button"
                    onClick={() => loadProfile(creator.name, creator.id)}
                    className="group rounded-xl border border-slate-200 bg-white p-5 flex flex-col items-center text-center hover:border-[#2563EB]/50 hover:bg-[#F8FAFF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  >
                    <SafeImage
                      src={creator.headshotUrl}
                      alt={`Avatar de ${creator.displayName}`}
                      fallbackText={creator.displayName}
                      className="h-16 w-16 rounded-full object-cover bg-slate-100 group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="mt-3 flex items-center justify-center gap-1 max-w-full">
                      <span className="font-semibold text-sm text-slate-900 truncate group-hover:text-[#2563EB] transition-colors">
                        {creator.displayName}
                      </span>
                      {creator.hasVerifiedBadge && (
                        <BadgeCheck
                          className="h-4 w-4 text-[#2563EB] shrink-0"
                          aria-label="Conta verificada"
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate max-w-full">@{creator.name}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400 line-clamp-1">
                      {creator.tagline}
                    </p>
                  </button>
                ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>BloxBusca · Consulta pública de perfis do Roblox</span>
          <span>Não afiliado à Roblox Corporation</span>
        </div>
      </footer>
    </div>
  );
}
