import { useEffect, useState } from 'react';
import { ArrowRight, Shield } from 'lucide-react';
import type { RobloxAuthUser } from '../types/auth';
import { SafeImage } from './SafeImage';

const EB_CREST_URL = '/assets/eb_brasao_oficial.png';
const VALIDATION_BG_URL = '/assets/aistudio/Valida__o_do_Ex_rcito_Brasileiro_d7a91e73.png';

interface LoginSequenceViewProps {
  user: RobloxAuthUser | null;
  onComplete: () => void;
}

function GoldenLaurelRing() {
  const leftLeaves = [
    { cx: 50, cy: 146, rotate: -25 },
    { cx: 36, cy: 130, rotate: -40 },
    { cx: 26, cy: 112, rotate: -55 },
    { cx: 20, cy: 92, rotate: -72 },
    { cx: 20, cy: 71, rotate: -92 },
    { cx: 26, cy: 52, rotate: -112 },
    { cx: 37, cy: 36, rotate: -130 },
    { cx: 52, cy: 23, rotate: -148 },
  ];

  return (
    <svg
      viewBox="0 0 180 180"
      className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="eb-laurel-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F4DC7A" />
          <stop offset="50%" stopColor="#C9A227" />
          <stop offset="100%" stopColor="#8F6E13" />
        </linearGradient>
      </defs>
      <circle
        cx="90"
        cy="90"
        r="64"
        fill="none"
        stroke="url(#eb-laurel-gold)"
        strokeWidth="2.5"
        opacity="0.88"
      />
      {leftLeaves.map((leaf, i) => (
        <g key={`l-${i}`}>
          <ellipse
            cx={leaf.cx}
            cy={leaf.cy}
            rx="10"
            ry="4.2"
            fill="url(#eb-laurel-gold)"
            transform={`rotate(${leaf.rotate} ${leaf.cx} ${leaf.cy})`}
          />
          <ellipse
            cx={180 - leaf.cx}
            cy={leaf.cy}
            rx="10"
            ry="4.2"
            fill="url(#eb-laurel-gold)"
            transform={`rotate(${-leaf.rotate} ${180 - leaf.cx} ${leaf.cy})`}
          />
        </g>
      ))}
      <path
        d="M 62 152 Q 90 166 118 152"
        fill="none"
        stroke="url(#eb-laurel-gold)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LoginSequenceView({ user, onComplete }: LoginSequenceViewProps) {
  const [stage, setStage] = useState<'loading' | 'welcome'>('loading');
  const [crestFailed, setCrestFailed] = useState(false);

  useEffect(() => {
    const toWelcome = window.setTimeout(() => {
      setStage('welcome');
    }, 2400);

    return () => {
      window.clearTimeout(toWelcome);
    };
  }, []);

  const roleLabel = user?.groupRoleName?.trim() || 'Integrante do EB';
  const accountName = user?.username || user?.displayName || 'Militar';

  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center px-6 py-12 overflow-hidden bg-[#0A120B]">
      {/* Exact user-provided military validation background */}
      <img
        src={VALIDATION_BG_URL}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Tight feathered dark olive blur veil strictly over the baked-in center avatar/text/bar */}
      <div
        aria-hidden="true"
        className="eb-validation-scrim pointer-events-none absolute left-1/2 top-[41%] -translate-x-1/2 -translate-y-1/2 backdrop-blur-xl"
      />

      {/* Subtle overall atmospheric vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_38%,rgba(5,10,6,0.36)_100%)]"
      />

      {stage === 'loading' ? (
        <div
          key="loading-stage"
          className="relative z-10 -mt-[12vh] sm:-mt-[10vh] flex flex-col items-center text-center eb-animate-fade-up"
          aria-live="polite"
        >
          {/* User's real Roblox headshot (no beret) framed in a golden laurel wreath */}
          <div className="relative h-40 w-40 sm:h-44 sm:w-44 flex items-center justify-center">
            <GoldenLaurelRing />
            <span
              className="pointer-events-none absolute inset-[14px] rounded-full border-2 border-transparent border-t-[#F4DC7A] animate-spin"
              aria-hidden="true"
            />
            <div className="relative rounded-full p-1 bg-[#0B140C] shadow-[0_14px_34px_rgba(0,0,0,0.6)]">
              <SafeImage
                src={user?.avatarUrl ?? null}
                alt={`Rosto de ${accountName}`}
                fallbackText={accountName}
                className="h-28 w-28 sm:h-[120px] sm:w-[120px] rounded-full object-cover bg-[#1D3120]"
              />
            </div>
          </div>

          <h2 className="mt-4 font-display text-2xl sm:text-[1.7rem] font-extrabold tracking-[0.14em] uppercase text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)]">
            EB DO SIT
          </h2>
          <p className="mt-1.5 text-sm sm:text-[15px] text-[#DCE4D8] tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]">
            Validando acesso no grupo...
          </p>

          {/* Smooth gold progress bar */}
          <div className="mt-5 w-60 sm:w-72 h-2 rounded-full bg-[#3A4336]/75 border border-[#C9A227]/30 overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
            <div className="h-full rounded-full bg-gradient-to-r from-[#A58119] via-[#F2D15B] to-[#C9A227] eb-animate-progress" />
          </div>
        </div>
      ) : (
        <div
          key="welcome-stage"
          className="relative z-10 -mt-[10vh] sm:-mt-[8vh] flex flex-col items-center text-center max-w-lg eb-animate-fade-up"
          aria-live="polite"
        >
          {/* User avatar circle (no beret) with golden laurel wreath and EB crest badge */}
          <div className="relative h-40 w-40 sm:h-44 sm:w-44 flex items-center justify-center mb-3">
            <GoldenLaurelRing />
            <div className="relative rounded-full p-1 bg-[#0B140C] shadow-[0_18px_44px_rgba(0,0,0,0.65)]">
              <SafeImage
                src={user?.avatarUrl ?? null}
                alt={`Rosto de ${accountName}`}
                fallbackText={accountName}
                className="h-28 w-28 sm:h-[120px] sm:w-[120px] rounded-full object-cover bg-[#1D3120]"
              />
            </div>
            {!crestFailed ? (
              <img
                src={EB_CREST_URL}
                alt="Brasão do Exército Brasileiro"
                onError={() => setCrestFailed(true)}
                className="h-11 w-auto object-contain absolute bottom-1 right-2 drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
              />
            ) : (
              <div className="h-9 w-9 rounded-full bg-[#162318] border border-[#C9A227] flex items-center justify-center absolute bottom-2 right-2">
                <Shield className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
              </div>
            )}
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.75)]">
            Bem-vindo
          </h1>

          <div className="eb-gold-rule h-[2px] w-32 sm:w-40 mx-auto my-4 opacity-90" aria-hidden="true" />

          <p className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] text-[#E8CC6C] drop-shadow-[0_3px_12px_rgba(0,0,0,0.75)]">
            {roleLabel}
          </p>
          <p className="mt-1.5 text-lg sm:text-xl font-semibold text-[#F4F6F1] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
            {accountName}
          </p>

          <button
            type="button"
            onClick={onComplete}
            className="mt-7 inline-flex items-center gap-2 px-7 py-3 rounded-lg bg-[#E3B92A] text-[#111A12] text-sm font-extrabold uppercase tracking-[0.08em] hover:bg-[#EEC63A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#E3B92A]/45 transition-colors cursor-pointer min-h-[46px] shadow-[0_10px_24px_rgba(0,0,0,0.5)]"
          >
            <span>Continuar</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
