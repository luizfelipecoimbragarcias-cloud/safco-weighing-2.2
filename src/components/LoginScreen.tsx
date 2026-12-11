import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import {
  LogoutReason,
  MidnightAutoSaveInfo,
  UserAccount,
  UserSession,
} from '../types/auth';
import {
  ALL_PERMISSION_IDS,
  authenticateUserAccount,
  buildSessionFromAccount,
  createUserAccount,
  LAST_ACTIVITY_STORAGE_KEY,
} from '../utils/accessControl';
import {
  buildSelectableUserHints,
  loadRecentUsers,
  RecentUserHint,
  recordRecentUser,
} from '../utils/storageVault';

interface LoginScreenProps {
  accounts: UserAccount[];
  logoutReason: LogoutReason | null;
  lastMidnightSave: MidnightAutoSaveInfo | null;
  onSaveAccounts: (nextAccounts: UserAccount[]) => void;
  onLogin: (session: UserSession) => void;
}

type AuthTab = 'login' | 'register';

function formatSavedTimePtBr(iso?: string): string {
  if (!iso) return '00:00';
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function LoginScreen({
  accounts,
  logoutReason,
  lastMidnightSave,
  onSaveAccounts,
  onLogin,
}: LoginScreenProps) {
  const isFirstSetup = accounts.length === 0;

  const [activeTab, setActiveTab] = useState<AuthTab>('login');

  // Login
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [filterUserHints, setFilterUserHints] = useState(false);
  const [recentUsers, setRecentUsers] = useState<RecentUserHint[]>(() =>
    loadRecentUsers(),
  );

  const userPickerRef = useRef<HTMLDivElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRecentUsers(loadRecentUsers());
  }, [accounts]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        userPickerRef.current &&
        !userPickerRef.current.contains(event.target as Node)
      ) {
        setShowUserDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectableHints = useMemo(
    () =>
      buildSelectableUserHints(
        recentUsers,
        accounts,
        filterUserHints ? username : '',
      ),
    [recentUsers, accounts, filterUserHints, username],
  );

  // Primeiro acesso (Administrador inicial) ou Criar conta (Operador pendente)
  const [fullName, setFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [department, setDepartment] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelectRecentUser = (hint: RecentUserHint) => {
    setUsername(hint.username);
    setShowUserDropdown(false);
    setErrorMessage(null);
    window.setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 0);
  };

  const handleLoginSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    const auth = authenticateUserAccount(accounts, username, password);
    if (!auth.ok) {
      setErrorMessage(auth.error);
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    const updatedHints = recordRecentUser({
      username: auth.account.username,
      fullName: auth.account.fullName,
      department: auth.account.department,
    });
    setRecentUsers(updatedHints);
    try {
      window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage write errors
    }

    window.setTimeout(() => {
      onLogin(buildSessionFromAccount(auth.account, rememberMe, new Date()));
      setIsSubmitting(false);
    }, 150);
  };

  const handleCreateFirstAdmin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('As senhas digitadas não conferem.');
      return;
    }

    const created = createUserAccount([], {
      fullName,
      username: regUsername,
      department: department || 'Administração',
      password: regPassword,
      role: 'admin',
      status: 'authorized',
      permissions: ALL_PERMISSION_IDS,
      authorizedBy: regUsername.trim() || 'Administrador inicial',
    });

    if (!created.ok) {
      setErrorMessage(created.error);
      return;
    }

    setErrorMessage(null);
    onSaveAccounts([created.account]);
    const updatedHints = recordRecentUser({
      username: created.account.username,
      fullName: created.account.fullName,
      department: created.account.department,
    });
    setRecentUsers(updatedHints);
    try {
      window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage write errors
    }
    onLogin(buildSessionFromAccount(created.account, true, new Date()));
  };

  const handleRegisterAccount = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('As senhas digitadas não conferem.');
      return;
    }

    const created = createUserAccount(accounts, {
      fullName,
      username: regUsername,
      department,
      password: regPassword,
      role: 'operator',
      status: 'pending',
      permissions: [],
    });

    if (!created.ok) {
      setErrorMessage(created.error);
      return;
    }

    onSaveAccounts([created.account, ...accounts]);
    setErrorMessage(null);
    setStatusMessage(
      `Conta criada para ${created.account.fullName} (@${created.account.username}). Aguarde a autorização de um administrador na aba Gerenciar Acesso para entrar.`,
    );
    setUsername(created.account.username);
    setPassword('');
    setFullName('');
    setRegUsername('');
    setDepartment('');
    setRegPassword('');
    setRegConfirmPassword('');
    setActiveTab('login');
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F6F8F7]">
      {/* Painel Institucional Esquerdo */}
      <section className="lg:col-span-6 relative flex flex-col justify-between bg-[#00421C] text-white px-8 py-10 sm:px-12 sm:py-12 overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 800 800"
          className="pointer-events-none absolute -right-40 -bottom-44 w-[680px] h-[680px] opacity-15"
          fill="none"
        >
          <ellipse
            cx="400"
            cy="400"
            rx="340"
            ry="230"
            transform="rotate(-18 400 400)"
            stroke="#8FC7A8"
            strokeWidth="22"
          />
          <circle cx="150" cy="240" r="46" fill="#0090DA" />
          <path
            d="M40 620 C 220 510, 480 710, 760 560"
            stroke="#F47900"
            strokeWidth="18"
            strokeLinecap="round"
          />
        </svg>

        <div className="relative z-10 space-y-8">
          <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm max-w-xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
              <div className="flex items-center justify-center sm:pr-4 sm:border-r sm:border-[#DCE5DF]">
                <BrandLogo
                  variant="safco"
                  className="h-16 sm:h-20 w-auto max-w-full"
                />
              </div>
              <div className="flex items-center justify-center">
                <BrandLogo
                  variant="papaya"
                  className="h-16 sm:h-20 w-auto max-w-full"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 max-w-xl pt-2">
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-white text-balance">
              SAFCO WEIGHING
            </h1>
            <p className="text-base sm:text-lg text-[#DDECE3] leading-relaxed max-w-lg">
              Sistema dedicado à gestão operacional de pesagem, controle de
              lotes e acompanhamento da qualidade no recebimento da fruta.
            </p>
          </div>
        </div>

        <div className="relative z-10 pt-10 space-y-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#B7DAC6]">
            <span>Pesagem Operacional</span>
            <span aria-hidden="true">·</span>
            <span>Controle de Frutas</span>
            <span aria-hidden="true">·</span>
            <span>Controle de Descarte</span>
          </div>

          <div className="h-1.5 w-full max-w-md rounded-full overflow-hidden flex bg-white/10">
            <div className="w-2/5 bg-[#8FC7A8]" />
            <div className="w-1/5 bg-[#0090DA]" />
            <div className="w-1/5 bg-[#F47900]" />
            <div className="w-1/5 bg-[#E61910]" />
          </div>
        </div>
      </section>

      {/* Painel de Autenticação Direito */}
      <main className="lg:col-span-6 flex items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-[460px]">
          <div className="bg-white border border-[#DCE5DF] rounded-2xl p-7 sm:p-9 space-y-6">
            {logoutReason === 'midnight' && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-[#0090DA]/30 bg-[#0090DA]/8 px-4 py-3 text-xs text-[#0B4A6F]"
              >
                <Clock className="h-4 w-4 shrink-0 mt-0.5 text-[#0090DA]" />
                <span>
                  Fechamento automático da meia-noite executado
                  {lastMidnightSave
                    ? ` (${formatSavedTimePtBr(lastMidnightSave.savedAt)})`
                    : ''}
                  : todos os dados foram salvos e o sistema retornou à tela de
                  login.
                </span>
              </div>
            )}

            {logoutReason === 'revoked' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-[#E61910]/25 bg-[#E61910]/6 px-4 py-3 text-xs text-[#B8140C]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
                <span>
                  Sua sessão foi encerrada porque a conta foi bloqueada ou
                  removida pelo administrador.
                </span>
              </div>
            )}

            {isFirstSetup ? (
              <>
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0090DA]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Configuração inicial do sistema</span>
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight text-[#00421C]">
                    Criar Conta Administradora
                  </h2>
                  <p className="text-sm text-[#4A6154] leading-relaxed">
                    Nenhuma conta foi cadastrada ainda. Crie o administrador
                    principal para acessar e autorizar os demais operadores.
                  </p>
                </div>

                <form
                  onSubmit={handleCreateFirstAdmin}
                  noValidate
                  className="space-y-4"
                >
                  {errorMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-[#E61910]/25 bg-[#E61910]/5 px-4 py-3 text-xs text-[#B8140C]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label
                      htmlFor="setup-fullname"
                      className="block text-xs font-medium text-[#112218]"
                    >
                      Nome completo
                    </label>
                    <input
                      id="setup-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Ex.: Supervisor SAFCO"
                      className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="setup-username"
                        className="block text-xs font-medium text-[#112218]"
                      >
                        Usuário administrador
                      </label>
                      <input
                        id="setup-username"
                        type="text"
                        value={regUsername}
                        onChange={(e) => {
                          setRegUsername(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Ex.: admin.safco"
                        className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="setup-dept"
                        className="block text-xs font-medium text-[#112218]"
                      >
                        Setor (opcional)
                      </label>
                      <input
                        id="setup-dept"
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Supervisão"
                        className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="setup-password"
                        className="block text-xs font-medium text-[#112218]"
                      >
                        Senha
                      </label>
                      <input
                        id="setup-password"
                        type={showRegPassword ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => {
                          setRegPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Mínimo 4 caracteres"
                        className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="setup-confirm-password"
                        className="block text-xs font-medium text-[#112218]"
                      >
                        Confirmar senha
                      </label>
                      <input
                        id="setup-confirm-password"
                        type={showRegPassword ? 'text' : 'password'}
                        value={regConfirmPassword}
                        onChange={(e) => {
                          setRegConfirmPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Repita a senha"
                        className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-[#4A6154] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showRegPassword}
                      onChange={(e) => setShowRegPassword(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-[#CEDAD3] accent-[#005221]"
                    />
                    <span>Mostrar senhas</span>
                  </label>

                  <button
                    type="submit"
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#00421C] cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#F47900]" />
                    <span>Criar administrador e entrar</span>
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <h2 className="text-2xl font-bold tracking-tight text-[#00421C]">
                      {activeTab === 'login'
                        ? 'Acesso ao Sistema'
                        : 'Criar Conta'}
                    </h2>
                    <p className="text-sm text-[#4A6154] leading-relaxed">
                      {activeTab === 'login'
                        ? 'Entre com seu usuário autorizado e senha para iniciar os trabalhos.'
                        : 'Cadastre seus dados para solicitar liberação na aba Gerenciar Acesso.'}
                    </p>
                  </div>

                  {/* Alternador Entrar / Criar Conta */}
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F6F8F7] border border-[#E6EDE8]">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('login');
                        setErrorMessage(null);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        activeTab === 'login'
                          ? 'bg-white text-[#00421C] shadow-xs'
                          : 'text-[#5C7366] hover:text-[#112218]'
                      }`}
                    >
                      Entrar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('register');
                        setErrorMessage(null);
                        setStatusMessage(null);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        activeTab === 'register'
                          ? 'bg-white text-[#00421C] shadow-xs'
                          : 'text-[#5C7366] hover:text-[#112218]'
                      }`}
                    >
                      Criar conta
                    </button>
                  </div>
                </div>

                {statusMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-xl border border-[#005221]/25 bg-[#005221]/6 px-4 py-3 text-xs text-[#00421C]"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#005221] shrink-0 mt-0.5" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-[#E61910]/25 bg-[#E61910]/5 px-4 py-3 text-xs text-[#B8140C]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {activeTab === 'login' ? (
                  <form
                    onSubmit={handleLoginSubmit}
                    noValidate
                    className="space-y-4"
                  >
                    <div ref={userPickerRef} className="space-y-1.5 relative">
                      <label
                        htmlFor="username"
                        className="block text-sm font-medium text-[#112218]"
                      >
                        Usuário ou matrícula
                      </label>
                      <div className="relative">
                        <User
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C7366]"
                        />
                        <input
                          id="username"
                          name="username"
                          type="text"
                          autoComplete="username"
                          value={username}
                          onFocus={() => {
                            setFilterUserHints(false);
                            setShowUserDropdown(true);
                          }}
                          onClick={() => {
                            setFilterUserHints(false);
                            setShowUserDropdown(true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setShowUserDropdown(false);
                          }}
                          onChange={(e) => {
                            setUsername(e.target.value);
                            setFilterUserHints(true);
                            setShowUserDropdown(true);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          placeholder="Clique para escolher ou digite seu usuário"
                          className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white pl-10 pr-10 text-sm text-[#112218] placeholder:text-[#86998E] transition-colors focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                        />
                        {recentUsers.length > 0 && (
                          <button
                            type="button"
                            aria-label="Mostrar usuários que já acessaram"
                            onClick={() => {
                              setFilterUserHints(false);
                              setShowUserDropdown((prev) => !prev);
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#5C7366] hover:bg-[#F1F5F2] hover:text-[#112218] cursor-pointer"
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform ${
                                showUserDropdown ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>

                      {showUserDropdown && selectableHints.length > 0 && (
                        <div
                          role="listbox"
                          aria-label="Usuários que já usaram este sistema"
                          className="absolute left-0 right-0 z-30 mt-1 rounded-xl border border-[#CEDAD3] bg-white shadow-lg overflow-hidden max-h-56 overflow-y-auto divide-y divide-[#EEF2EF]"
                        >
                          <div className="px-3 py-1.5 bg-[#F6F8F7] text-[11px] font-medium text-[#5C7366]">
                            Usuários que já acessaram (selecione e digite a
                            senha)
                          </div>
                          {selectableHints.map((hint) => (
                            <button
                              key={hint.username}
                              type="button"
                              role="option"
                              aria-selected={username === hint.username}
                              onClick={() => handleSelectRecentUser(hint)}
                              className="w-full px-3.5 py-2.5 text-left hover:bg-[#005221]/6 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <span className="block text-xs font-semibold text-[#112218] truncate">
                                  {hint.fullName}
                                </span>
                                <span className="block text-[11px] font-mono text-[#5C7366] truncate">
                                  @{hint.username}
                                  {hint.department
                                    ? ` · ${hint.department}`
                                    : ''}
                                </span>
                              </div>
                              <span className="text-[11px] font-medium text-[#005221] shrink-0">
                                Selecionar
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="password"
                        className="block text-sm font-medium text-[#112218]"
                      >
                        Senha
                      </label>
                      <div className="relative">
                        <Lock
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C7366]"
                        />
                        <input
                          ref={passwordInputRef}
                          id="password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          placeholder="Digite sua senha"
                          className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white pl-10 pr-12 text-sm text-[#112218] placeholder:text-[#86998E] transition-colors focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword ? 'Ocultar senha' : 'Mostrar senha'
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#5C7366] hover:bg-[#F1F5F2] hover:text-[#112218] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0090DA]"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <label className="inline-flex items-center gap-2.5 text-sm text-[#4A6154] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="h-4 w-4 rounded border-[#CEDAD3] text-[#005221] accent-[#005221] focus:ring-[#005221]"
                        />
                        <span>Manter sessão até 00:00</span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#00421C] active:bg-[#003416] disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
                    >
                      <span>
                        {isSubmitting ? 'Entrando...' : 'Entrar no sistema'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={handleRegisterAccount}
                    noValidate
                    className="space-y-3.5"
                  >
                    <div className="space-y-1">
                      <label
                        htmlFor="reg-fullname"
                        className="block text-xs font-medium text-[#112218]"
                      >
                        Nome completo
                      </label>
                      <input
                        id="reg-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Ex.: Maria Oliveira"
                        className="w-full min-h-[40px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="reg-username"
                          className="block text-xs font-medium text-[#112218]"
                        >
                          Usuário ou matrícula
                        </label>
                        <input
                          id="reg-username"
                          type="text"
                          value={regUsername}
                          onChange={(e) => {
                            setRegUsername(e.target.value);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          placeholder="Ex.: maria.balanca"
                          className="w-full min-h-[40px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="reg-dept"
                          className="block text-xs font-medium text-[#112218]"
                        >
                          Setor (opcional)
                        </label>
                        <input
                          id="reg-dept"
                          type="text"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          placeholder="Recebimento / Descarte"
                          className="w-full min-h-[40px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="reg-password"
                          className="block text-xs font-medium text-[#112218]"
                        >
                          Senha
                        </label>
                        <input
                          id="reg-password"
                          type={showRegPassword ? 'text' : 'password'}
                          value={regPassword}
                          onChange={(e) => {
                            setRegPassword(e.target.value);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          placeholder="Mínimo 4 caracteres"
                          className="w-full min-h-[40px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="reg-confirm-password"
                          className="block text-xs font-medium text-[#112218]"
                        >
                          Confirmar senha
                        </label>
                        <input
                          id="reg-confirm-password"
                          type={showRegPassword ? 'text' : 'password'}
                          value={regConfirmPassword}
                          onChange={(e) => {
                            setRegConfirmPassword(e.target.value);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          placeholder="Repita a senha"
                          className="w-full min-h-[40px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-[#4A6154] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={showRegPassword}
                        onChange={(e) => setShowRegPassword(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-[#CEDAD3] accent-[#005221]"
                      />
                      <span>Mostrar senhas</span>
                    </label>

                    <button
                      type="submit"
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] hover:bg-[#00421C] px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      <UserPlus className="h-4 w-4 text-[#F47900]" />
                      <span>Solicitar criação de conta</span>
                    </button>
                  </form>
                )}
              </>
            )}

            <div className="pt-4 border-t border-[#E6EDE8] flex items-center justify-between gap-4 text-xs text-[#5C7366]">
              <span>SAFCO WEIGHING</span>
              <span>South American Fruit Company</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
