import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, LogOut, Shield, Star } from 'lucide-react';
import type { AuthStatusResponse, RobloxAuthUser } from './types/auth';
import type { FeaturedCreator, RobloxProfileData } from './types/roblox';
import { SearchBar } from './components/SearchBar';
import { ProfileView } from './components/ProfileView';
import { ProfileSkeleton } from './components/ProfileSkeleton';
import { RobloxLoginView } from './components/RobloxLoginView';
import { LoginSequenceView } from './components/LoginSequenceView';
import { PortalHubView } from './components/PortalHubView';
import { RanksMenuView } from './components/RanksMenuView';
import { SafeImage } from './components/SafeImage';
import patentesBgUrl from './assets/images/patentes_tactical_bg_1798848187848.jpg';

const EB_CREST_URL = '/assets/eb_brasao_oficial.png';

type AppTab = 'login' | 'sequence' | 'hub' | 'ranksMenu' | 'ranks';
type RankMode = 'treino' | 'venda';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('login');
  const [rankMode, setRankMode] = useState<RankMode>('treino');
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [authConnected, setAuthConnected] = useState(false);
  const [authUser, setAuthUser] = useState<RobloxAuthUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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

  const loadAuthStatus = useCallback(async (targetTab: 'hub' | 'sequence' | null = null) => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as AuthStatusResponse;
      setOauthConfigured(Boolean(data.oauthConfigured));
      setAuthConnected(Boolean(data.connected));
      setAuthUser(data.user ?? null);
      if (targetTab && data.connected) {
        setActiveTab(targetTab);
      }
    } catch {
      // Keep quiet if unavailable
    } finally {
      setIsCheckingAuth(false);
    }
  }, []);

  const handleSequenceComplete = useCallback(() => {
    setActiveTab('hub');
  }, []);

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
    void loadAuthStatus('hub');
    void loadGroupMembers();
  }, [loadAuthStatus, loadGroupMembers]);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      const res = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        setAuthConnected(false);
        setAuthUser(null);
        setActiveTab('login');
      }
    } finally {
      setIsLoggingOut(false);
    }
  }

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
    setActiveTab('ranks');
    window.setTimeout(() => {
      searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchInputRef.current?.focus();
    }, 100);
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

  if (isCheckingAuth) {
    return (
      <div className="eb-hub-surface min-h-screen flex items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#C9A227]" aria-label="Carregando" />
      </div>
    );
  }

  if (activeTab === 'login' && !authConnected) {
    return (
      <RobloxLoginView
        oauthConfigured={oauthConfigured}
        onLoginSuccess={() => loadAuthStatus('sequence')}
      />
    );
  }

  if (activeTab === 'sequence') {
    return (
      <LoginSequenceView
        user={authUser}
        onComplete={handleSequenceComplete}
      />
    );
  }

  if (activeTab === 'hub') {
    return (
      <PortalHubView
        user={authUser}
        isLoggingOut={isLoggingOut}
        groupMembers={groupMembers}
        isLoadingMembers={isLoadingMembers}
        onOpenRanks={() => setActiveTab('ranks')}
        onMemberRoleChanged={(userId, roleName) => {
          setGroupMembers((list) =>
            list.map((member) =>
              member.id === userId ? { ...member, tagline: roleName } : member,
            ),
          );
        }}
        onLogout={handleLogout}
      />
    );
  }

  if (activeTab === 'ranksMenu') {
    return (
      <RanksMenuView
        user={authUser}
        isLoggingOut={isLoggingOut}
        onBack={() => setActiveTab('hub')}
        onSelectMode={(mode) => {
          setRankMode(mode);
          setActiveTab('ranks');
        }}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-clip text-white bg-[#0B120C]">
      {/* Photorealistic tactical camo + full-height waving Brazilian flag backdrop */}
      <img
        src={patentesBgUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 w-full h-full object-cover object-center"
      />
      {/* Moody atmospheric scrim so center controls pop sharply without hiding the flag */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_62%_60%_at_46%_50%,rgba(8,15,9,0.5)_0%,rgba(6,12,7,0.22)_58%,rgba(5,10,6,0.52)_100%)]"
      />

      {/* Beveled metallic tactical border frame & side brackets */}
      <div
        className="pointer-events-none fixed inset-3 sm:inset-5 border border-[#C9A227]/42 rounded-xl z-10 shadow-[inset_0_0_24px_rgba(0,0,0,0.5)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed left-0 top-[22%] bottom-[22%] w-2.5 sm:w-3.5 eb-tactical-rail-left z-10"
        aria-hidden="true"
      >
        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-36 w-[3px] bg-gradient-to-b from-transparent via-[#F0CE59] to-transparent shadow-[0_0_12px_rgba(240,206,89,0.7)]" />
      </div>
      <div
        className="pointer-events-none fixed right-0 top-[22%] bottom-[22%] w-2.5 sm:w-3.5 eb-tactical-rail-right z-10"
        aria-hidden="true"
      >
        <div className="absolute right-0 top-1/2 -translate-y-1/2 h-36 w-[3px] bg-gradient-to-b from-transparent via-[#F0CE59] to-transparent shadow-[0_0_12px_rgba(240,206,89,0.7)]" />
      </div>
      {/* Subtle bottom gold trim accent */}
      <div
        className="pointer-events-none fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 h-[2px] w-48 sm:w-80 bg-gradient-to-r from-transparent via-[#E5BE3A]/90 to-transparent z-10"
        aria-hidden="true"
      />

      {/* Large embossed official EB crest watermark centered behind the search bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 flex items-center justify-center pt-10"
      >
        {!crestFailed ? (
          <img
            src={EB_CREST_URL}
            alt=""
            onError={() => setCrestFailed(true)}
            className="h-[340px] sm:h-[430px] md:h-[480px] w-auto object-contain opacity-[0.42] drop-shadow-[0_18px_40px_rgba(0,0,0,0.8)]"
          />
        ) : (
          <Shield className="h-56 w-56 text-[#C9A227]/25" />
        )}
      </div>

      {/* Top Tactical Header: Back | Chamfered ★ EB DO SIT ★ | Account Pill */}
      <header className="relative z-20 w-full px-4 sm:px-8 pt-0 flex flex-col">
        <div className="max-w-[1440px] w-full mx-auto flex items-start justify-between gap-3">
          {/* Left Back Pill */}
          <div className="pt-5 sm:pt-6 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab(authConnected ? 'hub' : 'login');
                setProfile(null);
                setErrorMessage(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#C9A227]/35 bg-[#121D13]/85 backdrop-blur-sm text-xs font-semibold text-[#E8EEE5] hover:text-[#E8CC6C] hover:border-[#C9A227]/75 transition-colors cursor-pointer shadow-[0_6px_18px_rgba(0,0,0,0.4)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voltar</span>
            </button>
          </div>

          {/* Center Chamfered Gold-Trimmed Emblem Plaque */}
          <div className="relative mx-auto flex-1 flex justify-center min-w-0">
            <div className="eb-title-plaque relative px-7 sm:px-14 md:px-20 pt-3 sm:pt-3.5 pb-3.5 sm:pb-4 border-b-2 border-[#D8B238]/85 flex items-center gap-2.5 sm:gap-4">
              <Star
                className="h-4 w-4 sm:h-5 sm:w-5 text-[#E8BE3C] fill-[#E8BE3C] shrink-0 drop-shadow-[0_0_8px_rgba(232,190,60,0.55)]"
                aria-hidden="true"
              />
              <h1 className="font-display text-lg sm:text-3xl md:text-[2.15rem] font-extrabold tracking-[0.14em] uppercase whitespace-nowrap bg-gradient-to-b from-[#FBF4D8] via-[#E8D59C] to-[#B79B50] bg-clip-text text-transparent drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]">
                EB DO SIT
              </h1>
              <Star
                className="h-4 w-4 sm:h-5 sm:w-5 text-[#E8BE3C] fill-[#E8BE3C] shrink-0 drop-shadow-[0_0_8px_rgba(232,190,60,0.55)]"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Right Account Pill */}
          <div className="pt-5 sm:pt-6 shrink-0">
            {authConnected && authUser ? (
              <div className="flex items-center gap-2 rounded-full border border-[#C9A227]/35 bg-[#0F180F]/88 backdrop-blur-sm pl-1.5 pr-2 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.4)]">
                <SafeImage
                  src={authUser.avatarUrl}
                  alt={`Rosto de ${authUser.displayName}`}
                  fallbackText={authUser.displayName}
                  className="h-7 w-7 sm:h-8 sm:w-8 rounded-full object-cover bg-[#243A28] ring-1 ring-[#C9A227]/65 shrink-0"
                />
                <span className="hidden sm:inline text-xs font-semibold text-white whitespace-nowrap max-w-[130px] truncate">
                  @{authUser.username}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  aria-label="Sair"
                  title="Sair"
                  className="p-1.5 rounded-full text-[#C8D3C4] hover:text-[#E8CC6C] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('login')}
                className="px-4 py-2 rounded-full bg-[#E3B92A] text-[#111A12] text-xs font-extrabold uppercase tracking-wide hover:bg-[#EEC63A] transition-colors cursor-pointer"
              >
                Entrar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Centered Tactical Area */}
      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-10 sm:py-14">
        <div
          className={`w-full flex flex-col items-center text-center transition-all ${
            profile || isLoading || errorMessage ? 'mb-8' : '-mt-8 sm:-mt-12'
          }`}
        >
          <h2 className="font-display text-lg sm:text-[1.35rem] font-bold tracking-[0.02em] text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)] mb-4">
            Digite o nick do militar
          </h2>
          <SearchBar
            inputRef={searchInputRef}
            initialValue={searchQueryLabel}
            isLoadingProfile={isLoading}
            onSelectUser={loadProfile}
            variant="tactical"
          />
        </div>

        {/* Active Member Rank Switcher */}
        {(isLoading || errorMessage || profile) && (
          <section ref={profileSectionRef} className="w-full max-w-lg mx-auto scroll-mt-24">
            {isLoading && <ProfileSkeleton />}

            {!isLoading && errorMessage && (
              <div
                role="alert"
                className="rounded-2xl border border-red-400/45 bg-[#1B1212]/90 backdrop-blur-md p-7 text-center shadow-[0_20px_48px_rgba(0,0,0,0.55)]"
              >
                <AlertCircle className="h-8 w-8 text-red-300 mx-auto mb-3" aria-hidden="true" />
                <h3 className="text-lg font-bold text-white">Integrante não encontrado</h3>
                <p className="mt-1.5 text-sm text-red-100/90">{errorMessage}</p>
                <button
                  type="button"
                  onClick={handleFocusSearch}
                  className="mt-5 px-5 py-2.5 rounded-lg bg-[#E3B92A] text-[#111A12] text-sm font-extrabold hover:bg-[#EEC63A] transition-colors cursor-pointer"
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
      </main>
    </div>
  );
}
