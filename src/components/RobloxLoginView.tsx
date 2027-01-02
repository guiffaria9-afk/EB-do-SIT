import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, Loader2, LogIn, Shield } from 'lucide-react';

const EB_CREST_URL = '/assets/eb_brasao_oficial.png';

interface RobloxLoginViewProps {
  oauthConfigured: boolean;
  onLoginSuccess: () => Promise<void>;
}

function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function RobloxLoginView({ oauthConfigured, onLoginSuccess }: RobloxLoginViewProps) {
  const [connectingOAuth, setConnectingOAuth] = useState(false);
  const [showOAuthHelp, setShowOAuthHelp] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
        setConnectingOAuth(false);
        setError(null);
        void onLoginSuccess();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingOAuth(false);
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
  }, [onLoginSuccess]);

  async function handleRobloxOAuth() {
    setError(null);

    if (!oauthConfigured) {
      setShowOAuthHelp(true);
      setError('O login oficial do Roblox ainda não está configurado neste servidor.');
      return;
    }

    setConnectingOAuth(true);
    setShowOAuthHelp(false);

    try {
      const response = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await response.json().catch(() => ({}))) as {
        url?: string;
        configured?: boolean;
        error?: string;
      };

      if (!response.ok || !data.url) {
        setConnectingOAuth(false);
        if (data.configured === false) setShowOAuthHelp(true);
        setError(
          data.error ?? 'O login oficial do Roblox ainda não está configurado neste servidor.',
        );
        return;
      }

      const popup = window.open(data.url, 'roblox_oauth_popup', 'width=560,height=720');
      if (!popup) {
        setConnectingOAuth(false);
        setError(
          'O navegador bloqueou a janela do Roblox. Libere os pop-ups deste site e tente novamente.',
        );
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingOAuth(false);

        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const status = (await statusRes.json()) as { connected?: boolean };
            if (status.connected) {
              await onLoginSuccess();
            }
          }
        } catch {
          // Ignore transient status check errors when popup closes manually
        }
      }, 500);
    } catch {
      setConnectingOAuth(false);
      setError('Erro ao iniciar o login com o Roblox. Tente novamente.');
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
    <section className="relative min-h-screen flex flex-col items-center justify-center px-4 sm:px-6 py-12 overflow-hidden bg-[#0A120B]">
      {/* Exact reference background image */}
      <img
        src="/assets/aistudio/Tela_inicial_do_Ex_rcito_Brasileiro_9ed8b09a.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Seamless dark olive blur scrim strictly over the center emblem/title/button area so live elements stay crisp with no ghosting */}
      <div
        aria-hidden="true"
        className="eb-login-scrim pointer-events-none absolute left-1/2 top-[49%] -translate-x-1/2 -translate-y-1/2 backdrop-blur-xl"
      />

      {/* Subtle overall atmospheric vignette for crisp contrast on small screens */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(5,10,6,0.38)_100%)]"
      />

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center text-center">
        <div className="mb-3.5 sm:mb-4">
          {!crestFailed ? (
            <img
              src={EB_CREST_URL}
              alt="Brasão do Exército Brasileiro"
              onError={() => setCrestFailed(true)}
              className="h-24 sm:h-28 w-auto object-contain mx-auto drop-shadow-[0_10px_24px_rgba(0,0,0,0.7)]"
            />
          ) : (
            <div
              className="h-24 w-24 rounded-full bg-[#1F3322] ring-2 ring-[#C9A227]/50 flex items-center justify-center mx-auto"
              role="img"
              aria-label="Brasão do Exército Brasileiro"
            >
              <Shield className="h-12 w-12 text-[#C9A227]" aria-hidden="true" />
            </div>
          )}
        </div>

        <h1 className="font-display text-3xl sm:text-[2.45rem] font-extrabold tracking-[0.14em] text-white uppercase drop-shadow-[0_4px_18px_rgba(0,0,0,0.75)]">
          EB DO SIT
        </h1>
        <div className="eb-gold-rule h-[2px] w-28 sm:w-32 mx-auto mt-2.5 opacity-95" aria-hidden="true" />

        <button
          type="button"
          onClick={handleRobloxOAuth}
          disabled={connectingOAuth}
          className="mt-7 w-full max-w-[300px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#E3B92A] text-[#111A12] text-[15px] font-bold hover:bg-[#EEC63A] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#E3B92A]/45 disabled:opacity-65 disabled:hover:translate-y-0 disabled:cursor-not-allowed transition-all cursor-pointer shadow-[0_12px_30px_rgba(0,0,0,0.55)] min-h-[52px]"
        >
          {connectingOAuth ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>Conectando ao Roblox...</span>
            </>
          ) : (
            <>
              <LogIn className="h-[18px] w-[18px]" aria-hidden="true" />
              <span>Continuar com Roblox</span>
            </>
          )}
        </button>

        {error && (
          <div
            role="alert"
            className="mt-4 w-full max-w-[320px] flex items-start gap-2.5 rounded-xl border border-red-400/45 bg-red-950/80 backdrop-blur-sm p-3 text-left text-xs sm:text-sm text-red-100 shadow-lg"
          >
            <AlertCircle className="h-4 w-4 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {showOAuthHelp && !oauthConfigured && (
          <div className="mt-4 w-full max-w-[320px] rounded-xl border border-[#C9A227]/35 bg-[#0E170F]/92 backdrop-blur-sm p-3.5 text-left space-y-2 shadow-lg">
            <p className="text-[11px] text-[#D5DDD2] leading-relaxed">
              Adicione <span className="font-mono text-white">ROBLOX_CLIENT_ID</span> e{' '}
              <span className="font-mono text-white">ROBLOX_CLIENT_SECRET</span> nos Secrets /
              Environment e cadastre esta URL de retorno no Roblox:
            </p>
            <div className="flex items-center gap-2 rounded-lg bg-[#09100A] border border-[#2E4632] px-2.5 py-1.5">
              <code className="text-[11px] text-[#E4EAE1] font-mono truncate flex-1">
                {callbackUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyCallback}
                aria-label="Copiar URL de retorno"
                className="p-1 rounded text-[#C2CEBE] hover:text-[#E8CC6C] hover:bg-[#1E3122] transition-colors cursor-pointer shrink-0"
              >
                {copiedCallback ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
