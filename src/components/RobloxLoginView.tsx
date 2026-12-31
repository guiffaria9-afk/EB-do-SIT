import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  LogIn,
  LogOut,
  Shield,
} from 'lucide-react';
import type { RobloxAuthUser } from '../types/auth';
import { SafeImage } from './SafeImage';

const EB_CREST_URL = '/assets/eb_brasao_oficial.png';

interface RobloxLoginViewProps {
  configured: boolean;
  connected: boolean;
  user: RobloxAuthUser | null;
  isCheckingStatus: boolean;
  onAuthChanged: () => Promise<void>;
  onGoToRanks: () => void;
}

function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function RobloxLoginView({
  configured,
  connected,
  user,
  isCheckingStatus,
  onAuthChanged,
  onGoToRanks,
}: RobloxLoginViewProps) {
  const [connecting, setConnecting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const callbackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback';

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        void onAuthChanged().then(() => {
          onGoToRanks();
        });
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(
          typeof event.data?.error === 'string' && event.data.error.trim()
            ? event.data.error
            : 'Não foi possível concluir o login com o Roblox.',
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onAuthChanged, onGoToRanks]);

  async function handleConnect() {
    setError(null);
    setConnecting(true);

    try {
      const response = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await response.json()) as { url?: string; error?: string };

      if (!response.ok || !data.url) {
        setConnecting(false);
        setError(
          data.error ??
            'O login com o Roblox ainda não está configurado neste servidor.',
        );
        return;
      }

      const popup = window.open(data.url, 'roblox_oauth_popup', 'width=560,height=720');
      if (!popup) {
        setConnecting(false);
        setError(
          'O navegador bloqueou a janela de login. Libere os pop-ups deste site e tente novamente.',
        );
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);

        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const status = (await statusRes.json()) as { connected?: boolean };
            if (status.connected) {
              await onAuthChanged();
              onGoToRanks();
            }
          }
        } catch {
          // Ignore transient status check errors when popup closes manually
        }
      }, 500);
    } catch {
      setConnecting(false);
      setError('Erro ao iniciar o login com o Roblox. Tente novamente.');
    }
  }

  async function handleLogout() {
    setError(null);
    setLoggingOut(true);
    try {
      const res = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        setError('Não foi possível encerrar a sessão agora.');
        return;
      }
      await onAuthChanged();
    } catch {
      setError('Erro de conexão ao sair da conta.');
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleCopyCallback() {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      setCopiedCallback(false);
    }
  }

  return (
    <section className="eb-hero-surface flex-1 flex items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
      <div className="w-full max-w-lg rounded-2xl border border-[#C9A227]/35 bg-[#121D14]/90 backdrop-blur-sm p-7 sm:p-9 shadow-[0_24px_60px_rgba(0,0,0,0.45)] text-center">
        <div className="flex justify-center mb-5">
          {!crestFailed ? (
            <img
              src={EB_CREST_URL}
              alt="Brasão do Exército Brasileiro"
              onError={() => setCrestFailed(true)}
              className="h-24 sm:h-28 w-auto object-contain mx-auto drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
            />
          ) : (
            <div
              className="h-20 w-20 rounded-full bg-[#1F3322] ring-2 ring-[#C9A227]/50 flex items-center justify-center"
              role="img"
              aria-label="Brasão do Exército Brasileiro"
            >
              <Shield className="h-10 w-10 text-[#C9A227]" aria-hidden="true" />
            </div>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
          Exército Brasileiro do SIT
        </h1>
        <div className="eb-gold-rule h-[2px] w-24 mx-auto mt-4 opacity-80" aria-hidden="true" />

        {isCheckingStatus ? (
          <div className="mt-8 flex flex-col items-center gap-3 text-[#C2CEBE] text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-[#C9A227]" aria-hidden="true" />
            <span>Verificando sessão...</span>
          </div>
        ) : connected && user ? (
          <div className="mt-7 space-y-6">
            <div className="rounded-xl border border-[#C9A227]/30 bg-[#1A2B1D] p-4 flex items-center gap-4 text-left">
              <SafeImage
                src={user.avatarUrl}
                alt={`Avatar de ${user.displayName}`}
                fallbackText={user.displayName}
                className="h-14 w-14 rounded-full object-cover bg-[#243A28] ring-2 ring-[#C9A227]/50 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-base text-white truncate">{user.displayName}</p>
                <p className="text-sm text-[#C2CEBE] truncate">@{user.username}</p>
                <p className="mt-0.5 font-mono tabular-nums text-xs text-[#E8CC6C]">
                  ID {user.id}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onGoToRanks}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C9A227] text-[#142016] text-sm font-bold hover:bg-[#D8B238] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8CC6C] transition-colors cursor-pointer min-h-[46px]"
              >
                <span>Ir para Patentes</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#3E5842] bg-[#1A2B1D] text-[#E4EAE1] text-sm font-semibold hover:bg-[#233A27] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] disabled:opacity-60 transition-colors cursor-pointer min-h-[46px]"
              >
                {loggingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Sair</span>
              </button>
            </div>

            {user.profileUrl && (
              <a
                href={user.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2CEBE] hover:text-[#E8CC6C] transition-colors"
              >
                <span>Abrir perfil no Roblox</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <p className="text-sm sm:text-[15px] text-[#D5DDD2] leading-relaxed [text-wrap:balance]">
              Entre com sua conta oficial do Roblox para acessar e gerenciar as patentes do grupo{' '}
              <span className="font-mono tabular-nums text-[#E8CC6C]">395546669</span>.
            </p>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-950/60 p-3.5 text-left text-xs sm:text-sm text-red-100"
              >
                <AlertCircle className="h-4 w-4 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{error}</p>
              </div>
            )}

            <button
              type="button"
              onClick={handleConnect}
              disabled={connecting || !configured}
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#C9A227] text-[#142016] text-sm sm:text-[15px] font-bold hover:bg-[#D8B238] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8CC6C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#121D14] disabled:opacity-55 disabled:cursor-not-allowed transition-colors cursor-pointer min-h-[48px]"
            >
              {connecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Aguardando login no Roblox...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Entrar com Roblox</span>
                </>
              )}
            </button>

            {!configured && (
              <div className="rounded-xl border border-[#C9A227]/30 bg-[#1A2B1D] p-4 text-left space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-[#E8CC6C] font-semibold">
                  <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Configuração pendente para login com Roblox</span>
                </div>
                <p className="text-xs text-[#C2CEBE] leading-relaxed">
                  Adicione <span className="font-mono text-white">ROBLOX_CLIENT_ID</span> e{' '}
                  <span className="font-mono text-white">ROBLOX_CLIENT_SECRET</span> nos Secrets do
                  servidor e cadastre a URL de retorno abaixo no Creator Hub do Roblox:
                </p>
                <div className="flex items-center gap-2 rounded-lg bg-[#0F1811] border border-[#2E4632] px-3 py-2">
                  <code className="text-[11px] text-[#E4EAE1] font-mono truncate flex-1">
                    {callbackUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCallback}
                    aria-label="Copiar URL de retorno"
                    className="p-1.5 rounded-md text-[#C2CEBE] hover:text-[#E8CC6C] hover:bg-[#1E3122] transition-colors cursor-pointer shrink-0"
                  >
                    {copiedCallback ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onGoToRanks}
                  className="w-full pt-1 text-xs font-semibold text-[#D5DDD2] hover:text-[#E8CC6C] underline underline-offset-4 transition-colors cursor-pointer"
                >
                  Abrir painel de patentes mesmo assim
                </button>
              </div>
            )}

            <p className="text-[11px] text-[#98A896] leading-relaxed">
              O login é feito em uma janela segura do próprio Roblox. Sua senha nunca passa por este
              site.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
