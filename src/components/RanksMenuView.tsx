import { useState } from 'react';
import { ArrowLeft, LogOut, Shield } from 'lucide-react';
import type { RobloxAuthUser } from '../types/auth';
import { SafeImage } from './SafeImage';

const EB_CREST_URL = '/assets/eb_brasao_oficial.png';

interface RanksMenuViewProps {
  user: RobloxAuthUser | null;
  isLoggingOut: boolean;
  onBack: () => void;
  onSelectMode: (mode: 'treino' | 'venda') => void;
  onLogout: () => void;
}

export function RanksMenuView({
  user,
  isLoggingOut,
  onBack,
  onSelectMode,
  onLogout,
}: RanksMenuViewProps) {
  const [crestFailed, setCrestFailed] = useState(false);

  const renderCrest = () =>
    !crestFailed ? (
      <img
        src={EB_CREST_URL}
        alt="Brasão do Exército Brasileiro"
        onError={() => setCrestFailed(true)}
        className="h-20 sm:h-24 w-auto object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)] transition-transform duration-300 group-hover:scale-105"
      />
    ) : (
      <Shield className="h-12 w-12 text-[#C9A227]" aria-hidden="true" />
    );

  return (
    <section className="eb-hub-surface min-h-screen flex flex-col relative overflow-hidden">
      <div
        className="h-[3px] w-full bg-gradient-to-r from-transparent via-[#C9A227] to-transparent opacity-80"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-5 sm:inset-8 border border-[#C9A227]/12 rounded-2xl"
        aria-hidden="true"
      />

      {/* Top centered title with back + account actions */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-8 sm:pt-10 pb-4 flex flex-col items-center">
        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-start mb-5 sm:mb-0 sm:absolute sm:left-8 sm:top-8">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#C9A227]/35 bg-[#121D14]/85 backdrop-blur-sm text-xs font-semibold text-[#E4EAE1] hover:text-[#E8CC6C] hover:border-[#C9A227]/70 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voltar</span>
          </button>

          {user && (
            <div className="flex sm:hidden items-center gap-2 rounded-full border border-[#C9A227]/35 bg-[#121D14]/85 backdrop-blur-sm pl-1.5 pr-2 py-1">
              <SafeImage
                src={user.avatarUrl}
                alt={`Rosto de ${user.displayName}`}
                fallbackText={user.displayName}
                className="h-7 w-7 rounded-full object-cover bg-[#243A28] ring-1 ring-[#C9A227]/60 shrink-0"
              />
              <button
                type="button"
                onClick={onLogout}
                disabled={isLoggingOut}
                aria-label="Sair"
                className="p-1 rounded-full text-[#C2CEBE] hover:text-[#E8CC6C] transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {user && (
          <div className="hidden sm:flex sm:absolute sm:right-8 sm:top-8 items-center gap-2.5 rounded-full border border-[#C9A227]/35 bg-[#121D14]/85 backdrop-blur-sm pl-1.5 pr-2 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
            <SafeImage
              src={user.avatarUrl}
              alt={`Rosto de ${user.displayName}`}
              fallbackText={user.displayName}
              className="h-8 w-8 rounded-full object-cover bg-[#243A28] ring-1 ring-[#C9A227]/60 shrink-0"
            />
            <span className="text-xs font-semibold text-white max-w-[130px] truncate">
              @{user.username}
            </span>
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              aria-label="Sair"
              title="Sair"
              className="p-1.5 rounded-full text-[#C2CEBE] hover:text-[#E8CC6C] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <h1 className="text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold tracking-[0.16em] text-white uppercase text-center leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.5)]">
          EB DO SIT
        </h1>
        <div className="eb-gold-rule h-[2px] w-36 sm:w-48 mt-4 opacity-90" aria-hidden="true" />
      </header>

      {/* Center two smaller circular medallions */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="flex flex-col sm:flex-row items-start justify-center gap-12 sm:gap-20">
          {/* Left Circle: Patente por treino */}
          <div className="flex flex-col items-center w-48 sm:w-52 text-center">
            <button
              type="button"
              onClick={() => onSelectMode('treino')}
              className="group relative h-32 w-32 sm:h-40 sm:w-40 rounded-full eb-medallion border-2 border-[#C9A227]/70 hover:border-[#E8CC6C] flex items-center justify-center transition-all duration-300 hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C9A227]/40 cursor-pointer"
              aria-label="Abrir Patente por treino"
            >
              <span
                className="pointer-events-none absolute inset-2 rounded-full border border-[#C9A227]/25 group-hover:border-[#E8CC6C]/45 transition-colors"
                aria-hidden="true"
              />
              {renderCrest()}
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('treino')}
              className="mt-4 font-display text-base sm:text-lg font-bold tracking-[0.04em] text-[#F4F6F1] hover:text-[#E8CC6C] transition-colors cursor-pointer leading-snug"
            >
              Patente por treino
            </button>
          </div>

          {/* Right Circle: Por venda (Somente Vendedores) */}
          <div className="flex flex-col items-center w-48 sm:w-52 text-center">
            <button
              type="button"
              onClick={() => onSelectMode('venda')}
              className="group relative h-32 w-32 sm:h-40 sm:w-40 rounded-full eb-medallion border-2 border-[#C9A227]/70 hover:border-[#E8CC6C] flex items-center justify-center transition-all duration-300 hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C9A227]/40 cursor-pointer"
              aria-label="Abrir Por venda (Somente Vendedores)"
            >
              <span
                className="pointer-events-none absolute inset-2 rounded-full border border-[#C9A227]/25 group-hover:border-[#E8CC6C]/45 transition-colors"
                aria-hidden="true"
              />
              {renderCrest()}
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('venda')}
              className="mt-4 font-display text-base sm:text-lg font-bold tracking-[0.04em] text-[#F4F6F1] hover:text-[#E8CC6C] transition-colors cursor-pointer leading-snug"
            >
              Por venda
            </button>
            <span className="mt-1 text-xs sm:text-[13px] font-medium text-[#C9A227]/90">
              (Somente Vendedores)
            </span>
          </div>
        </div>
      </main>
    </section>
  );
}
