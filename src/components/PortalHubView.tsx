import { useState, type ReactNode } from 'react';
import { ArrowLeft, Award, ExternalLink, LogOut, Shield, ShoppingBag, User } from 'lucide-react';
import type { RobloxAuthUser } from '../types/auth';
import type { FeaturedCreator } from '../types/roblox';
import { SafeImage } from './SafeImage';
import { AnyRankPanel } from './AnyRankPanel';
import patentesBgUrl from '../assets/images/patentes_tactical_bg_1798848187848.jpg';

const EB_CREST_URL = '/assets/eb_brasao_oficial.png';

interface PortalHubViewProps {
  user: RobloxAuthUser | null;
  isLoggingOut: boolean;
  groupMembers: FeaturedCreator[];
  isLoadingMembers: boolean;
  onOpenRanks: () => void;
  onMemberRoleChanged: (userId: number, roleName: string) => void;
  onLogout: () => void;
}

type HubSection = 'home' | 'loja' | 'perfil' | 'darRank';

function PatenteIcon() {
  return (
    <svg viewBox="0 0 36 36" className="h-6 w-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]" aria-hidden="true">
      <defs>
        <linearGradient id="eb-chev-green" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B8A3E" />
          <stop offset="100%" stopColor="#1B4F20" />
        </linearGradient>
        <linearGradient id="eb-chev-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5DD72" />
          <stop offset="100%" stopColor="#C79A18" />
        </linearGradient>
      </defs>
      <path
        d="M8 8.5L18 16.5L28 8.5V19L18 28L8 19V8.5Z"
        fill="url(#eb-chev-green)"
        stroke="#0F2A11"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M8 8.5H13.2L18 13.8L22.8 8.5H28L18 20.2L8 8.5Z"
        fill="url(#eb-chev-gold)"
      />
    </svg>
  );
}

function LojaIcon() {
  return (
    <svg viewBox="0 0 36 36" className="h-6 w-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]" aria-hidden="true">
      <path
        d="M17 13.5C17 9.8 19.2 7.5 21.8 7.5C24.4 7.5 26.6 9.8 26.6 13.5"
        fill="none"
        stroke="#F4C94E"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path d="M15.5 13H28.5L29.5 26.5H14.5L15.5 13Z" fill="#E39D24" />
      <path
        d="M11 15C11 11.4 13.1 9.2 15.6 9.2C18.1 9.2 20.2 11.4 20.2 15"
        fill="none"
        stroke="#F9B4D2"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path d="M8.5 14.5H22.5L23.6 28.5H7.4L8.5 14.5Z" fill="#E0318A" />
      <path d="M8.5 14.5H12.2L11.5 28.5H7.4L8.5 14.5Z" fill="#C22274" />
    </svg>
  );
}

function PerfilIcon() {
  return (
    <svg viewBox="0 0 36 36" className="h-6 w-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]" aria-hidden="true">
      <defs>
        <linearGradient id="eb-user-blue" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#7DA7BD" />
          <stop offset="100%" stopColor="#35586E" />
        </linearGradient>
      </defs>
      <circle cx="18" cy="12.5" r="6" fill="url(#eb-user-blue)" />
      <path
        d="M7.5 28C8.3 22.3 12.6 19.6 18 19.6C23.4 19.6 27.7 22.3 28.5 28C28.6 28.7 28 29.2 27.3 29.2H8.7C8 29.2 7.4 28.7 7.5 28Z"
        fill="url(#eb-user-blue)"
      />
    </svg>
  );
}

export function PortalHubView({
  user,
  isLoggingOut,
  groupMembers,
  isLoadingMembers,
  onOpenRanks,
  onMemberRoleChanged,
  onLogout,
}: PortalHubViewProps) {
  const [section, setSection] = useState<HubSection>('home');
  const [crestFailed, setCrestFailed] = useState(false);

  const roleLabel = user?.groupRoleName?.trim() || 'Integrante do EB';

  const navItems: {
    id: 'patente' | 'loja' | 'perfil';
    label: string;
    icon: ReactNode;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'patente',
      label: 'Patente',
      icon: <PatenteIcon />,
      active: false,
      onClick: onOpenRanks,
    },
    {
      id: 'loja',
      label: 'Loja',
      icon: <LojaIcon />,
      active: section === 'loja',
      onClick: () => setSection('loja'),
    },
    {
      id: 'perfil',
      label: 'Perfil',
      icon: <PerfilIcon />,
      active: section === 'perfil',
      onClick: () => setSection('perfil'),
    },
  ];

  return (
    <section className="eb-hub-surface min-h-screen relative flex flex-col md:flex-row overflow-hidden p-3 sm:p-5 md:p-6">
      {/* Thin rounded outer gold frame matching the mockup */}
      <div
        className="pointer-events-none fixed inset-2.5 sm:inset-3.5 border border-[#C9A227]/18 rounded-2xl"
        aria-hidden="true"
      />

      {/* Left vertical sidebar card (compact horizontal bar on small mobile) */}
      <aside
        aria-label="Menu principal"
        className="relative z-20 w-full md:w-[205px] lg:w-[220px] shrink-0 rounded-2xl border border-[#C9A227]/35 bg-[#152113]/82 backdrop-blur-sm shadow-[0_18px_42px_rgba(0,0,0,0.45)] p-3 sm:p-4 md:py-6 md:px-4 flex flex-row md:flex-col items-center md:items-stretch justify-around md:justify-start gap-2 md:gap-4"
      >
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`group flex items-center gap-3 md:gap-3.5 rounded-xl px-2.5 py-2 md:px-2 md:py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8CC6C]/60 ${
              item.active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
            }`}
          >
            <span
              className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full eb-medallion flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                item.active
                  ? 'border border-[#E8CC6C]/90 ring-2 ring-[#C9A227]/30'
                  : 'border border-[#C9A227]/55 group-hover:border-[#E8CC6C]/85'
              }`}
            >
              {item.icon}
            </span>
            <span
              className={`font-display text-xs sm:text-sm md:text-[15px] font-semibold tracking-wide transition-colors ${
                item.active ? 'text-[#E8CC6C]' : 'text-[#EEF2EA] group-hover:text-[#E8CC6C]'
              }`}
            >
              {item.label}
            </span>
          </button>
        ))}

        {/* Bottom-most action: Assign any rank to any group member */}
        <div className="md:mt-auto md:pt-4 md:border-t md:border-[#C9A227]/20">
          <button
            type="button"
            onClick={() => setSection('darRank')}
            className={`group w-full flex items-center gap-3 md:gap-3.5 rounded-xl px-2.5 py-2 md:px-2 md:py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8CC6C]/60 ${
              section === 'darRank' ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
            }`}
          >
            <span
              className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full eb-medallion flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                section === 'darRank'
                  ? 'border border-[#E8CC6C]/90 ring-2 ring-[#C9A227]/30'
                  : 'border border-[#C9A227]/55 group-hover:border-[#E8CC6C]/85'
              }`}
            >
              <Award className="h-5 w-5 text-[#E8CC6C]" aria-hidden="true" />
            </span>
            <span
              className={`font-display text-xs sm:text-sm md:text-[15px] font-semibold tracking-wide transition-colors whitespace-nowrap ${
                section === 'darRank' ? 'text-[#E8CC6C]' : 'text-[#EEF2EA] group-hover:text-[#E8CC6C]'
              }`}
            >
              Dar Rank
            </span>
          </button>
        </div>
      </aside>

      {/* Main area right of sidebar */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Top bar: centered EB DO SIT + top-right account pill */}
        <header className="relative w-full pt-6 md:pt-7 pb-4 px-2 sm:px-6 flex flex-col items-center">
          {user && (
            <div className="md:absolute md:right-4 md:top-5 mb-4 md:mb-0 flex items-center gap-2.5 rounded-full border border-[#C9A227]/40 bg-[#0F180F]/90 backdrop-blur-sm pl-1.5 pr-2 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.4)]">
              <button
                type="button"
                onClick={() => setSection('perfil')}
                className="flex items-center gap-2.5 cursor-pointer rounded-full pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8CC6C]/60"
                title="Ver meu perfil"
              >
                <SafeImage
                  src={user.avatarUrl}
                  alt={`Rosto de ${user.displayName}`}
                  fallbackText={user.displayName}
                  className="h-8 w-8 rounded-full object-cover bg-[#243A28] ring-1 ring-[#C9A227]/65 shrink-0"
                />
                <span className="text-xs font-semibold text-white max-w-[140px] truncate">
                  @{user.username}
                </span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                disabled={isLoggingOut}
                aria-label="Sair"
                title="Sair"
                className="p-1.5 rounded-full text-[#C8D3C4] hover:text-[#E8CC6C] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSection('home')}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8CC6C]/50 rounded-lg px-2"
          >
            <h1 className="font-display text-[clamp(2rem,4.4vw,3.35rem)] font-extrabold tracking-[0.16em] text-white uppercase text-center leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.55)]">
              EB DO SIT
            </h1>
          </button>
          <div className="eb-gold-rule h-[2px] w-36 sm:w-44 mt-3.5 opacity-90" aria-hidden="true" />
        </header>

        {/* Center stage */}
        <main className="flex-1 flex flex-col items-center justify-center px-4 py-10 md:py-12">
          {section === 'home' && (
            <div className="flex flex-col items-center text-center eb-animate-fade-up">
              {!crestFailed ? (
                <img
                  src={EB_CREST_URL}
                  alt="Brasão do Exército Brasileiro"
                  onError={() => setCrestFailed(true)}
                  className="h-52 sm:h-64 md:h-72 w-auto object-contain drop-shadow-[0_20px_42px_rgba(0,0,0,0.72)]"
                />
              ) : (
                <div
                  className="h-44 w-44 rounded-full bg-[#1C2E1E] ring-2 ring-[#C9A227]/60 flex items-center justify-center"
                  role="img"
                  aria-label="Brasão do Exército Brasileiro"
                >
                  <Shield className="h-20 w-20 text-[#C9A227]" aria-hidden="true" />
                </div>
              )}

              <p className="mt-7 font-serif text-lg sm:text-2xl md:text-[1.65rem] font-semibold tracking-[0.06em] text-[#F4F6F1] uppercase drop-shadow-[0_4px_14px_rgba(0,0,0,0.7)]">
                BRAÇO FORTE <span className="mx-1.5 text-[#E8CC6C]">•</span> MÃO AMIGA
              </p>
            </div>
          )}

          {section === 'loja' && (
            <div className="w-full max-w-md rounded-2xl border border-[#C9A227]/35 bg-[#121D12]/88 backdrop-blur-sm p-8 text-center shadow-[0_20px_48px_rgba(0,0,0,0.5)] eb-animate-fade-up">
              <div className="h-16 w-16 rounded-full eb-medallion border border-[#C9A227]/60 mx-auto flex items-center justify-center mb-5">
                <ShoppingBag className="h-7 w-7 text-[#E8CC6C]" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white tracking-wide uppercase">
                Loja
              </h2>
              <div className="eb-gold-rule h-[2px] w-24 mx-auto my-3.5 opacity-85" aria-hidden="true" />
              <p className="text-sm text-[#CDD6C9] leading-relaxed">
                Em breve você poderá acessar os itens e uniformes oficiais do Exército Brasileiro do SIT por aqui.
              </p>
              <button
                type="button"
                onClick={() => setSection('home')}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#C9A227]/50 text-[#E8CC6C] text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#C9A227]/12 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Voltar ao início</span>
              </button>
            </div>
          )}

          {section === 'perfil' && (
            <div className="relative w-full max-w-2xl rounded-2xl border border-[#C9A227]/50 bg-[#0D160E] overflow-hidden shadow-[0_26px_64px_rgba(0,0,0,0.68)] eb-animate-fade-up">
              {/* Top Brazilian green & gold accent strip */}
              <div
                className="h-1.5 w-full bg-gradient-to-r from-[#0C6B32] via-[#E5BE3A] to-[#0C3C8A]"
                aria-hidden="true"
              />

              {/* Photorealistic waving Brazilian flag + camo background inside card */}
              <img
                src={patentesBgUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-right opacity-55"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0C160D]/94 via-[#0E1A10]/82 to-[#0D1810]/55"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A130B]/92 via-transparent to-[#0A130B]/40"
              />

              {/* Subtle embossed official EB crest watermark */}
              {!crestFailed && (
                <img
                  src={EB_CREST_URL}
                  alt=""
                  aria-hidden="true"
                  onError={() => setCrestFailed(true)}
                  className="pointer-events-none select-none absolute -right-6 -bottom-6 h-52 w-auto object-contain opacity-[0.18]"
                />
              )}

              <div className="relative z-10 p-6 sm:p-8">
                {user ? (
                  <>
                    {/* Header badge row */}
                    <div className="flex items-center justify-between gap-3 pb-5 border-b border-[#C9A227]/25">
                      <div className="flex items-center gap-3 min-w-0">
                        {!crestFailed ? (
                          <img
                            src={EB_CREST_URL}
                            alt="Brasão do Exército Brasileiro"
                            onError={() => setCrestFailed(true)}
                            className="h-10 w-auto object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] shrink-0"
                          />
                        ) : (
                          <Shield className="h-8 w-8 text-[#E8CC6C] shrink-0" aria-hidden="true" />
                        )}
                        <div className="text-left min-w-0">
                          <p className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] text-[#E8CC6C] truncate">
                            Identificação Militar
                          </p>
                          <p className="text-[11px] uppercase tracking-[0.1em] text-[#C8D4C5] truncate">
                            Exército Brasileiro do SIT
                          </p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] font-bold px-2.5 py-1 rounded-md border border-[#C9A227]/45 bg-[#0A140B]/80 text-[#E8CC6C] shrink-0">
                        EB • 395546669
                      </span>
                    </div>

                    {/* Identity row */}
                    <div className="mt-6 flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6 text-center sm:text-left">
                      <div className="relative shrink-0">
                        <div className="rounded-full p-1 ring-2 ring-[#E8CC6C]/85 bg-[#0B140C] shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
                          <SafeImage
                            src={user.avatarUrl}
                            alt={`Rosto de ${user.displayName}`}
                            fallbackText={user.displayName}
                            className="h-28 w-28 sm:h-32 sm:w-32 rounded-full object-cover bg-[#1D3120]"
                          />
                        </div>
                        {!crestFailed && (
                          <img
                            src={EB_CREST_URL}
                            alt=""
                            aria-hidden="true"
                            className="h-9 w-auto object-contain absolute -bottom-1 -right-1 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]"
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 sm:pt-1">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[#A8B9A5]">
                          Nome do militar
                        </p>
                        <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-extrabold text-white truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
                          {user.displayName}
                        </h2>
                        <p className="text-sm font-medium text-[#D0DBD0] mt-0.5 truncate">
                          @{user.username}
                        </p>

                        <div className="eb-gold-rule h-[2px] w-28 mx-auto sm:mx-0 my-4 opacity-90" aria-hidden="true" />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                          <div className="rounded-xl border border-[#C9A227]/35 bg-[#0C160D]/82 backdrop-blur-sm px-4 py-3">
                            <p className="text-[10px] uppercase tracking-[0.12em] text-[#A8B9A5]">
                              Patente no grupo
                            </p>
                            <p className="mt-1 font-display text-base sm:text-lg font-extrabold text-[#E8CC6C] truncate">
                              {roleLabel}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#C9A227]/35 bg-[#0C160D]/82 backdrop-blur-sm px-4 py-3">
                            <p className="text-[10px] uppercase tracking-[0.12em] text-[#A8B9A5]">
                              Número do rank
                            </p>
                            <p className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-extrabold text-white">
                              {typeof user.groupRoleRank === 'number'
                                ? `Rank ${user.groupRoleRank}`
                                : '—'}
                            </p>
                          </div>
                        </div>

                        <p className="mt-3 text-[11px] text-[#B4C3B1] font-mono tabular-nums">
                          ID Roblox: <span className="text-white">{user.id}</span>
                        </p>
                      </div>
                    </div>

                    {/* Footer actions */}
                    <div className="mt-7 pt-5 border-t border-[#C9A227]/20 flex flex-wrap items-center justify-center sm:justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSection('home')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#C9A227]/50 bg-[#0D180E]/75 text-[#E8CC6C] text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#C9A227]/15 transition-colors cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Voltar</span>
                      </button>

                      {user.profileUrl && (
                        <a
                          href={user.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E3B92A] text-[#111A12] text-xs font-extrabold uppercase tracking-[0.06em] hover:bg-[#EEC63A] transition-colors shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
                        >
                          <span>Ver no Roblox</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-8 text-center space-y-4">
                    <div className="h-16 w-16 rounded-full eb-medallion border border-[#C9A227]/55 mx-auto flex items-center justify-center">
                      <User className="h-7 w-7 text-[#E8CC6C]" aria-hidden="true" />
                    </div>
                    <p className="text-sm text-[#CDD6C9]">Nenhum perfil carregado.</p>
                  </div>
                )}
              </div>
            </div>
          )}
          {section === 'darRank' && (
            <AnyRankPanel
              groupMembers={groupMembers}
              isLoadingMembers={isLoadingMembers}
              onBackHome={() => setSection('home')}
              onMemberRoleChanged={onMemberRoleChanged}
            />
          )}
        </main>
      </div>
    </section>
  );
}
