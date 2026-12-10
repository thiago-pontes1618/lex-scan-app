import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import {
  APP_PRODUCT_NAME,
  FEJEX_BRAND_NAME,
  FEJEX_LOGO_URL,
} from '../types/normative';

interface LoginScreenProps {
  onAuthenticated: (token: string, identifier: string) => void;
}

type AuthMode = 'loading' | 'login' | 'setup';

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [authMode, setAuthMode] = useState<AuthMode>('loading');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadAuthStatus() {
      try {
        const res = await fetch('/api/auth/status');
        const data = (await res.json()) as { configured?: boolean };
        if (!cancelled) {
          setAuthMode(data.configured ? 'login' : 'setup');
        }
      } catch {
        if (!cancelled) {
          setAuthMode('login');
        }
      }
    }
    void loadAuthStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting || authMode === 'loading') return;

    setErrorMessage(null);
    const trimmedId = identifier.trim();

    if (!trimmedId) {
      setErrorMessage('Informe seu usuário ou e-mail.');
      return;
    }

    if (!password) {
      setErrorMessage('Informe sua senha.');
      return;
    }

    if (authMode === 'setup') {
      if (password.length < 8) {
        setErrorMessage('A senha inicial deve ter pelo menos 8 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('As senhas digitadas não coincidem.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint = authMode === 'setup' ? '/api/auth/setup' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: trimmedId,
          password,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        token?: string;
        user?: { identifier?: string };
        error?: string;
      } | null;

      if (!response.ok || !payload?.token) {
        if (response.status === 409 && authMode === 'setup') {
          setAuthMode('login');
          setConfirmPassword('');
        }
        throw new Error(
          payload?.error || 'Não foi possível validar suas credenciais. Tente novamente.'
        );
      }

      onAuthenticated(payload.token, payload.user?.identifier || trimmedId);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Falha de comunicação com o servidor de autenticação.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 md:grid-cols-2 bg-[#060911] text-slate-100 overflow-x-hidden">
      {/* LEFT 50%: Centered FeJEx Brand Stage with Continuously Rotating Metallic Silver Ring */}
      <section
        aria-label="Identidade visual Lex Scan e FeJEx"
        className="relative flex flex-col items-center justify-center px-6 py-12 sm:py-16 md:py-12 bg-black overflow-hidden"
      >
        <div className="relative z-10 flex flex-col items-center text-center">
          {/* Rotating metallic silver ring around the fixed, centered FeJEx logo */}
          <div className="relative flex h-60 w-60 sm:h-72 sm:w-72 lg:h-80 lg:w-80 items-center justify-center">
            {/* Subtle outer counter-rotating metallic hairline ring */}
            <svg
              aria-hidden="true"
              viewBox="0 0 320 320"
              className="animate-silver-ring-ccw pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id="silverOuterTrack" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.1" />
                  <stop offset="40%" stopColor="#E2E8F0" stopOpacity="0.5" />
                  <stop offset="70%" stopColor="#64748B" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.38" />
                </linearGradient>
              </defs>
              <circle
                cx="160"
                cy="160"
                r="153"
                fill="none"
                stroke="url(#silverOuterTrack)"
                strokeWidth="1.2"
                strokeDasharray="68 32 16 32"
                strokeLinecap="round"
              />
            </svg>

            {/* Primary continuously rotating brushed metallic silver ring */}
            <svg
              aria-hidden="true"
              viewBox="0 0 320 320"
              className="animate-silver-ring-cw pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id="metallicSilverRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.96" />
                  <stop offset="25%" stopColor="#CBD5E1" stopOpacity="0.82" />
                  <stop offset="50%" stopColor="#475569" stopOpacity="0.22" />
                  <stop offset="75%" stopColor="#E2E8F0" stopOpacity="0.9" />
                  <stop offset="90%" stopColor="#38BDF8" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.96" />
                </linearGradient>
              </defs>

              <circle
                cx="160"
                cy="160"
                r="138"
                fill="none"
                stroke="#94A3B8"
                strokeOpacity="0.2"
                strokeWidth="2"
              />
              <circle
                cx="160"
                cy="160"
                r="138"
                fill="none"
                stroke="url(#metallicSilverRing)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="240 60 120 45"
              />
            </svg>

            {/* Fixed upright FeJEx logo centered inside the silver ring */}
            <div className="relative z-10 flex h-44 w-44 sm:h-52 sm:w-52 lg:h-56 lg:w-56 items-center justify-center rounded-full bg-black p-4">
              {logoFailed ? (
                <span className="font-display text-3xl font-bold tracking-tight text-slate-100">
                  FeJEx
                </span>
              ) : (
                <img
                  src={FEJEX_LOGO_URL}
                  alt={`Logo ${FEJEX_BRAND_NAME}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-full w-full object-contain select-none"
                />
              )}
            </div>
          </div>

          <div className="mt-7 max-w-xs space-y-1">
            <p className="font-display text-xl font-bold tracking-tight text-white">
              {APP_PRODUCT_NAME}
            </p>
            <p className="text-xs text-slate-400">{FEJEX_BRAND_NAME}</p>
          </div>
        </div>
      </section>

      {/* RIGHT 50%: Clean Login & Password Form */}
      <section
        aria-label="Acesso ao Lex Scan"
        className="flex flex-col items-center justify-center px-6 py-10 sm:px-10 md:px-12 lg:px-16 bg-[#070B14] border-t md:border-t-0 md:border-l border-slate-800/80"
      >
        <div className="w-full max-w-sm space-y-7">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              {authMode === 'setup' ? 'Configurar acesso inicial' : `Entrar no ${APP_PRODUCT_NAME}`}
            </h1>
            <p className="text-sm leading-relaxed text-slate-400">
              {authMode === 'setup'
                ? 'Defina o usuário e a senha inicial para liberar o ambiente.'
                : 'Informe suas credenciais para acessar a leitura de normativas.'}
            </p>
          </div>

          {authMode === 'loading' ? (
            <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-[#0B101C] p-5 text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-sky-400 shrink-0" />
              <span>Verificando acesso...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-medium text-slate-300"
                >
                  Usuário ou e-mail
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="nome@instituicao.edu.br"
                    className="w-full rounded-lg border border-slate-800 bg-[#0B101C] py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-600 focus:border-sky-400 transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-300"
                >
                  {authMode === 'setup' ? 'Senha (mínimo 8 caracteres)' : 'Senha'}
                </label>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      authMode === 'setup' ? 'new-password' : 'current-password'
                    }
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full rounded-lg border border-slate-800 bg-[#0B101C] py-2.5 pl-10 pr-12 text-sm text-slate-100 placeholder:text-slate-600 focus:border-sky-400 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {authMode === 'setup' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-confirm-password"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Confirmar senha
                  </label>
                  <div className="relative">
                    <Lock
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                    />
                    <input
                      id="login-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repita a senha"
                      className="w-full rounded-lg border border-slate-800 bg-[#0B101C] py-2.5 pl-10 pr-12 text-sm text-slate-100 placeholder:text-slate-600 focus:border-sky-400 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? 'Ocultar confirmação de senha'
                          : 'Mostrar confirmação de senha'
                      }
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/35 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>{authMode === 'setup' ? 'Configurando...' : 'Entrando...'}</span>
                  </>
                ) : (
                  <>
                    <span>{authMode === 'setup' ? 'Configurar e entrar' : 'Entrar'}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
