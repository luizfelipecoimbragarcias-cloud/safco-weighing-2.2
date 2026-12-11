import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  KeyRound,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AccountRole,
  AccountStatus,
  AppPermissionId,
  MidnightAutoSaveInfo,
  UserAccount,
  UserSession,
} from '../types/auth';
import {
  ALL_PERMISSION_IDS,
  authorizeAndConfigureAccount,
  CADASTRO_PERMISSION_IDS,
  createUserAccount,
  normalizePermissions,
  PERMISSION_CATALOG,
  PERMISSION_PRESETS,
  RECEBIMENTO_PERMISSION_IDS,
  removeUserAccount,
  resetAccountPassword,
  updateAccountStatus,
} from '../utils/accessControl';

interface GerenciarAcessoViewProps {
  currentSession: UserSession;
  accounts: UserAccount[];
  lastMidnightSave: MidnightAutoSaveInfo | null;
  onSaveAccounts: (nextAccounts: UserAccount[]) => void;
  onBack: () => void;
}

type AccountFilter = 'todos' | 'pending' | 'authorized' | 'blocked';

const PERMISSION_GROUPS: Array<{
  name: 'Principal' | 'Recebimento da fruta' | 'Operação' | 'Cadastro' | 'Sistema';
  toggleAllIds?: AppPermissionId[];
}> = [
  { name: 'Principal' },
  { name: 'Recebimento da fruta', toggleAllIds: RECEBIMENTO_PERMISSION_IDS },
  { name: 'Operação' },
  { name: 'Cadastro', toggleAllIds: CADASTRO_PERMISSION_IDS },
  { name: 'Sistema' },
];

function formatDateTimePtBr(iso?: string): string {
  if (!iso) return '—';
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

function getStatusLabel(status: AccountStatus): string {
  if (status === 'pending') return 'Aguardando autorização';
  if (status === 'authorized') return 'Autorizado';
  return 'Bloqueado';
}

function getStatusColorClass(status: AccountStatus): string {
  if (status === 'pending') return 'text-[#9A4B00]';
  if (status === 'authorized') return 'text-[#005221]';
  return 'text-[#B8140C]';
}

export function GerenciarAcessoView({
  currentSession,
  accounts,
  lastMidnightSave,
  onSaveAccounts,
  onBack,
}: GerenciarAcessoViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<AccountFilter>('todos');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(() => {
    const firstPending = accounts.find((a) => a.status === 'pending');
    return firstPending?.id ?? accounts[0]?.id ?? '';
  });

  // Estado de edição das permissões da conta selecionada
  const [draftRole, setDraftRole] = useState<AccountRole>('operator');
  const [draftPermissions, setDraftPermissions] = useState<AppPermissionId[]>(
    [],
  );

  // Redefinir senha da conta selecionada
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Criação rápida de conta pelo administrador
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newDepartment, setNewDepartment] = useState('');
  const [newAccountPassword, setNewAccountPassword] = useState('');
  const [newAccountRole, setNewAccountRole] = useState<AccountRole>('operator');
  const [newAccountAutoAuthorize, setNewAccountAutoAuthorize] = useState(true);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const selectedAccount =
    accounts.find((acc) => acc.id === selectedAccountId) ?? null;

  useEffect(() => {
    if (accounts.length === 0) {
      if (selectedAccountId) setSelectedAccountId('');
      return;
    }
    const stillExists = accounts.some((a) => a.id === selectedAccountId);
    if (!stillExists) {
      const pending = accounts.find((a) => a.status === 'pending');
      setSelectedAccountId(pending?.id ?? accounts[0].id);
    }
  }, [accounts, selectedAccountId]);

  useEffect(() => {
    if (!selectedAccount) {
      setDraftRole('operator');
      setDraftPermissions([]);
      return;
    }
    setDraftRole(selectedAccount.role);
    setDraftPermissions(normalizePermissions(selectedAccount.permissions));
    setShowResetPassword(false);
    setNewPasswordInput('');
    setConfirmDeleteId(null);
  }, [selectedAccount?.id, selectedAccount?.role, selectedAccount?.updatedAt]);

  const counts = useMemo(() => {
    let pending = 0;
    let authorized = 0;
    let blocked = 0;
    for (const acc of accounts) {
      if (acc.status === 'pending') pending += 1;
      else if (acc.status === 'authorized') authorized += 1;
      else blocked += 1;
    }
    return {
      total: accounts.length,
      pending,
      authorized,
      blocked,
    };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const orderRank: Record<AccountStatus, number> = {
      pending: 0,
      authorized: 1,
      blocked: 2,
    };
    return [...accounts]
      .sort((a, b) => {
        if (orderRank[a.status] !== orderRank[b.status]) {
          return orderRank[a.status] - orderRank[b.status];
        }
        return a.fullName.localeCompare(b.fullName, 'pt-BR');
      })
      .filter((acc) => {
        if (statusFilter !== 'todos' && acc.status !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          acc.fullName.toLowerCase().includes(q) ||
          acc.username.toLowerCase().includes(q) ||
          acc.department.toLowerCase().includes(q)
        );
      });
  }, [accounts, searchQuery, statusFilter]);

  const togglePermission = (permId: AppPermissionId) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setDraftPermissions((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : normalizePermissions([...prev, permId]),
    );
  };

  const toggleGroupPermissions = (groupIds: AppPermissionId[]) => {
    setErrorMessage(null);
    setStatusMessage(null);
    const allSelected = groupIds.every((id) => draftPermissions.includes(id));
    if (allSelected) {
      setDraftPermissions((prev) => prev.filter((id) => !groupIds.includes(id)));
    } else {
      setDraftPermissions((prev) =>
        normalizePermissions([...prev, ...groupIds]),
      );
    }
  };

  const applyPreset = (
    presetKey: keyof typeof PERMISSION_PRESETS | 'clear',
  ) => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (presetKey === 'clear') {
      setDraftPermissions([]);
      return;
    }
    setDraftPermissions([...PERMISSION_PRESETS[presetKey].permissions]);
  };

  const handleSavePermissionsAndAuthorize = () => {
    if (!selectedAccount) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (draftPermissions.length === 0) {
      setErrorMessage(
        'Selecione pelo menos uma aba ou módulo visível para autorizar esta pessoa.',
      );
      return;
    }

    const res = authorizeAndConfigureAccount(accounts, {
      accountId: selectedAccount.id,
      permissions: draftPermissions,
      role: draftRole,
      authorizedBy: currentSession.username,
      actorAccountId: currentSession.accountId,
    });

    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }

    onSaveAccounts(res.accounts);
    setStatusMessage(
      selectedAccount.status === 'pending'
        ? `Conta de ${selectedAccount.fullName} autorizada com ${draftPermissions.length} módulos liberados.`
        : `Permissões de ${selectedAccount.fullName} atualizadas (${draftPermissions.length} módulos visíveis).`,
    );
  };

  const handleChangeStatus = (nextStatus: AccountStatus) => {
    if (!selectedAccount) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (
      nextStatus === 'authorized' &&
      selectedAccount.permissions.length === 0 &&
      draftPermissions.length === 0
    ) {
      setErrorMessage(
        'Marque as abas e módulos que esta pessoa poderá acessar antes de autorizar.',
      );
      return;
    }

    if (nextStatus === 'authorized') {
      const permsToUse =
        draftPermissions.length > 0
          ? draftPermissions
          : selectedAccount.permissions;
      const res = authorizeAndConfigureAccount(accounts, {
        accountId: selectedAccount.id,
        permissions: permsToUse,
        role: draftRole,
        authorizedBy: currentSession.username,
        actorAccountId: currentSession.accountId,
      });
      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }
      onSaveAccounts(res.accounts);
      setStatusMessage(
        `Acesso de ${selectedAccount.fullName} autorizado com sucesso.`,
      );
      return;
    }

    const res = updateAccountStatus(accounts, {
      accountId: selectedAccount.id,
      status: nextStatus,
      actorAccountId: currentSession.accountId,
      authorizedBy: currentSession.username,
    });

    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }

    onSaveAccounts(res.accounts);
    setStatusMessage(
      nextStatus === 'blocked'
        ? `Conta de ${selectedAccount.fullName} bloqueada.`
        : `Status de ${selectedAccount.fullName} atualizado.`,
    );
  };

  const handleResetPasswordSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedAccount) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const res = resetAccountPassword(
      accounts,
      selectedAccount.id,
      newPasswordInput,
    );
    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }

    onSaveAccounts(res.accounts);
    setNewPasswordInput('');
    setShowResetPassword(false);
    setStatusMessage(
      `Senha de ${selectedAccount.fullName} redefinida com segurança.`,
    );
  };

  const handleDeleteAccount = (accountId: string) => {
    setErrorMessage(null);
    setStatusMessage(null);

    const target = accounts.find((a) => a.id === accountId);
    const res = removeUserAccount(
      accounts,
      accountId,
      currentSession.accountId,
    );
    if (!res.ok) {
      setErrorMessage(res.error);
      setConfirmDeleteId(null);
      return;
    }

    onSaveAccounts(res.accounts);
    setConfirmDeleteId(null);
    setStatusMessage(
      `Conta de ${target?.fullName ?? 'usuário'} removida do sistema.`,
    );
  };

  const handleCreateAccountSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const defaultPermissions: AppPermissionId[] =
      newAccountRole === 'admin'
        ? [...ALL_PERMISSION_IDS]
        : newAccountAutoAuthorize
          ? [...PERMISSION_PRESETS.recebimento.permissions]
          : [];

    const created = createUserAccount(accounts, {
      fullName: newFullName,
      username: newUsername,
      department: newDepartment,
      password: newAccountPassword,
      role: newAccountRole,
      status: newAccountAutoAuthorize ? 'authorized' : 'pending',
      permissions: defaultPermissions,
      authorizedBy: currentSession.username,
    });

    if (!created.ok) {
      setErrorMessage(created.error);
      return;
    }

    onSaveAccounts([created.account, ...accounts]);
    setSelectedAccountId(created.account.id);
    setNewFullName('');
    setNewUsername('');
    setNewDepartment('');
    setNewAccountPassword('');
    setNewAccountRole('operator');
    setShowCreateForm(false);
    setStatusMessage(
      newAccountAutoAuthorize
        ? `Conta "${created.account.username}" criada e autorizada. Ajuste abaixo as abas desejadas.`
        : `Conta "${created.account.username}" criada como pendente de autorização.`,
    );
  };

  const isEditingSelf = selectedAccount?.id === currentSession.accountId;

  return (
    <section className="space-y-4">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#005221]/10 text-[#005221] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#00421C]">
                Gerenciar Acesso
              </h1>
              <span className="text-xs font-medium text-[#0090DA]">
                · Autorização de contas e módulos visíveis
              </span>
            </div>
            <p className="text-xs text-[#4A6154]">
              Autorize novas contas criadas no login e defina exatamente quais
              abas e módulos cada pessoa pode visualizar.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((prev) => !prev);
              setErrorMessage(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#005221] hover:bg-[#00421C] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            {showCreateForm ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Fechar cadastro</span>
              </>
            ) : (
              <>
                <UserPlus className="h-3.5 w-3.5 text-[#F47900]" />
                <span>Nova conta</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar à Tela Inicial</span>
          </button>
        </div>
      </div>

      {/* KPIs + Aviso de Fechamento Diário à Meia-Noite */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#DCE5DF] rounded-xl px-4 py-3 space-y-0.5">
          <p className="text-[11px] text-[#5C7366]">Contas cadastradas</p>
          <p className="text-lg font-mono tabular-nums font-bold text-[#00421C]">
            {counts.total}
          </p>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-xl px-4 py-3 space-y-0.5">
          <p className="text-[11px] text-[#9A4B00]">Aguardando autorização</p>
          <p className="text-lg font-mono tabular-nums font-bold text-[#9A4B00]">
            {counts.pending}
          </p>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-xl px-4 py-3 space-y-0.5">
          <p className="text-[11px] text-[#005221]">Contas autorizadas</p>
          <p className="text-lg font-mono tabular-nums font-bold text-[#005221]">
            {counts.authorized}
          </p>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-xl px-4 py-3 space-y-0.5">
          <p className="text-[11px] text-[#5C7366]">Fechamento à meia-noite</p>
          <p className="text-xs font-medium text-[#112218] truncate">
            {lastMidnightSave
              ? `Último: ${formatDateTimePtBr(lastMidnightSave.savedAt)}`
              : 'Automático às 00:00'}
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#E61910]/30 bg-[#E61910]/6 px-4 py-2.5 text-xs text-[#B8140C]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
          <span>{errorMessage}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[#005221]/25 bg-[#005221]/6 px-4 py-2.5 text-xs text-[#00421C]"
        >
          <CheckCircle2 className="h-4 w-4 text-[#005221] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Formulário Opcional de Nova Conta pelo Administrador */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateAccountSubmit}
          noValidate
          className="bg-white border border-[#DCE5DF] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#EEF2EF] pb-3">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#005221]" />
              <h2 className="text-sm font-semibold text-[#00421C]">
                Cadastrar novo usuário
              </h2>
            </div>
            <span className="text-[11px] text-[#5C7366]">
              Após criar, ajuste as abas e módulos na lista abaixo
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="new-acc-fullname"
                className="block text-xs font-medium text-[#112218]"
              >
                Nome completo
              </label>
              <input
                id="new-acc-fullname"
                type="text"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Ex.: Carlos Souza"
                className="w-full min-h-[38px] rounded-xl border border-[#CEDAD3] bg-[#F6F8F7] px-3 text-xs text-[#112218] focus:border-[#005221] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="new-acc-username"
                className="block text-xs font-medium text-[#112218]"
              >
                Usuário / matrícula
              </label>
              <input
                id="new-acc-username"
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="Ex.: carlos.safco"
                className="w-full min-h-[38px] rounded-xl border border-[#CEDAD3] bg-[#F6F8F7] px-3 text-xs text-[#112218] focus:border-[#005221] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="new-acc-dept"
                className="block text-xs font-medium text-[#112218]"
              >
                Setor (opcional)
              </label>
              <input
                id="new-acc-dept"
                type="text"
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value)}
                placeholder="Ex.: Balança / Descarte"
                className="w-full min-h-[38px] rounded-xl border border-[#CEDAD3] bg-[#F6F8F7] px-3 text-xs text-[#112218] focus:border-[#005221] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="new-acc-pass"
                className="block text-xs font-medium text-[#112218]"
              >
                Senha inicial
              </label>
              <input
                id="new-acc-pass"
                type="password"
                value={newAccountPassword}
                onChange={(e) => setNewAccountPassword(e.target.value)}
                placeholder="Mínimo 4 caracteres"
                className="w-full min-h-[38px] rounded-xl border border-[#CEDAD3] bg-[#F6F8F7] px-3 text-xs text-[#112218] focus:border-[#005221] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#112218]">
              <label className="inline-flex items-center gap-2">
                <span className="text-[#5C7366]">Perfil:</span>
                <select
                  value={newAccountRole}
                  onChange={(e) =>
                    setNewAccountRole(e.target.value as AccountRole)
                  }
                  className="rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] px-2.5 py-1.5 text-xs font-medium text-[#112218] focus:border-[#005221] focus:outline-none"
                >
                  <option value="operator">Operador</option>
                  <option value="admin">Administrador</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newAccountAutoAuthorize}
                  onChange={(e) =>
                    setNewAccountAutoAuthorize(e.target.checked)
                  }
                  className="h-4 w-4 rounded border-[#CEDAD3] accent-[#005221]"
                />
                <span>Autorizar imediatamente após criar</span>
              </label>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#005221] hover:bg-[#00421C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#F47900]" />
              <span>Criar conta</span>
            </button>
          </div>
        </form>
      )}

      {/* Cockpit de Gerenciamento: Lista de Contas + Matriz de Abas e Módulos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Lista de Contas */}
        <div className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden">
          <div className="p-3.5 border-b border-[#EEF2EF] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#005221]" />
                <h2 className="text-sm font-semibold text-[#00421C]">
                  Contas criadas
                </h2>
              </div>
              <span className="font-mono tabular-nums text-[11px] text-[#5C7366]">
                {filteredAccounts.length}/{accounts.length}
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C7366]" />
              <input
                type="text"
                aria-label="Buscar conta por nome ou usuário"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nome, usuário ou setor..."
                className="w-full min-h-[34px] rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] pl-8 pr-2.5 text-xs text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 bg-[#F6F8F7] rounded-lg border border-[#E6EDE8]">
              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'pending', label: `Pend. (${counts.pending})` },
                  { id: 'authorized', label: 'Autoriz.' },
                  { id: 'blocked', label: 'Bloq.' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-1.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white text-[#00421C] shadow-xs font-semibold'
                      : 'text-[#5C7366] hover:text-[#112218]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredAccounts.length === 0 ? (
            <div className="px-4 py-12 text-center text-xs text-[#5C7366]">
              Nenhuma conta encontrada para os filtros atuais.
            </div>
          ) : (
            <div className="max-h-[460px] overflow-y-auto divide-y divide-[#EEF2EF]">
              {filteredAccounts.map((acc) => {
                const isSelected = acc.id === selectedAccountId;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setSelectedAccountId(acc.id);
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    aria-pressed={isSelected}
                    className={`w-full px-4 py-3 text-left transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-[#005221]/8'
                        : acc.status === 'pending'
                          ? 'bg-[#F47900]/5 hover:bg-[#F47900]/10'
                          : 'bg-white hover:bg-[#F6F8F7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#112218] truncate">
                        {acc.fullName}
                        {acc.id === currentSession.accountId && (
                          <span className="font-normal text-[#0090DA]">
                            {' '}
                            (Você)
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap ${getStatusColorClass(
                          acc.status,
                        )}`}
                      >
                        {getStatusLabel(acc.status)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#4A6154]">
                      <span className="font-mono truncate">
                        @{acc.username}
                        {acc.department ? ` · ${acc.department}` : ''}
                      </span>
                      <span className="font-mono tabular-nums text-[#5C7366] shrink-0">
                        {acc.role === 'admin' ? 'Admin' : 'Operador'} ·{' '}
                        {acc.permissions.length}/{ALL_PERMISSION_IDS.length}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Painel de Autorização e Escolha de Abas/Módulos */}
        <div className="lg:col-span-7">
          {!selectedAccount ? (
            <div className="bg-white border border-[#DCE5DF] rounded-2xl p-10 text-center text-xs text-[#5C7366]">
              Selecione uma conta ao lado para autorizar o acesso e definir as
              abas e módulos visíveis.
            </div>
          ) : (
            <div className="bg-white border border-[#DCE5DF] rounded-2xl p-5 space-y-5">
              {/* Cabeçalho da Conta Selecionada */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-[#EEF2EF]">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-bold text-[#00421C]">
                      @{selectedAccount.username}
                    </span>
                    <span aria-hidden="true" className="text-[#86998E]">
                      ·
                    </span>
                    <span
                      className={`font-semibold ${getStatusColorClass(
                        selectedAccount.status,
                      )}`}
                    >
                      {getStatusLabel(selectedAccount.status)}
                    </span>
                    {selectedAccount.department && (
                      <>
                        <span aria-hidden="true" className="text-[#86998E]">
                          ·
                        </span>
                        <span className="text-[#4A6154]">
                          {selectedAccount.department}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#112218] truncate">
                    {selectedAccount.fullName}
                  </h2>
                  <p className="text-[11px] text-[#5C7366]">
                    Criada em {formatDateTimePtBr(selectedAccount.createdAt)}
                    {selectedAccount.authorizedAt &&
                      ` · Autorizada em ${formatDateTimePtBr(
                        selectedAccount.authorizedAt,
                      )} por ${selectedAccount.authorizedBy ?? 'Admin'}`}
                  </p>
                </div>

                {/* Ações rápidas de status / senha / exclusão */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedAccount.status !== 'authorized' && (
                    <button
                      type="button"
                      onClick={() => handleChangeStatus('authorized')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#005221] hover:bg-[#00421C] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5 text-[#F47900]" />
                      <span>Autorizar conta</span>
                    </button>
                  )}

                  {selectedAccount.status === 'authorized' && !isEditingSelf && (
                    <button
                      type="button"
                      onClick={() => handleChangeStatus('blocked')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E61910]/30 bg-white hover:bg-[#E61910]/6 px-3 py-1.5 text-xs font-semibold text-[#B8140C] cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      <span>Bloquear</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowResetPassword((prev) => !prev);
                      setNewPasswordInput('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F6F8F7] px-3 py-1.5 text-xs font-medium text-[#112218] cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#0090DA]" />
                    <span>Trocar senha</span>
                  </button>

                  {!isEditingSelf && (
                    <>
                      {confirmDeleteId === selectedAccount.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteAccount(selectedAccount.id)
                            }
                            className="rounded-lg bg-[#E61910] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C9140C] cursor-pointer"
                          >
                            Confirmar exclusão
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-[#DCE5DF] px-2.5 py-1.5 text-xs font-medium text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedAccount.id)}
                          aria-label={`Excluir conta de ${selectedAccount.fullName}`}
                          className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-[#DCE5DF] text-[#5C7366] hover:border-[#E61910]/30 hover:bg-[#E61910]/8 hover:text-[#E61910] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {selectedAccount.status === 'pending' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#F47900]/40 bg-[#F47900]/8 px-3.5 py-2.5 text-xs text-[#7D3C00]">
                  <Clock className="h-4 w-4 shrink-0 mt-0.5 text-[#F47900]" />
                  <span>
                    Esta conta acabou de ser criada e ainda não pode entrar.
                    Marque abaixo as abas e módulos que deseja liberar e clique
                    em <strong>Autorizar e salvar acesso</strong>.
                  </span>
                </div>
              )}

              {/* Redefinição de senha inline */}
              {showResetPassword && (
                <form
                  onSubmit={handleResetPasswordSubmit}
                  className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-3.5 flex flex-col sm:flex-row sm:items-end gap-3"
                >
                  <div className="flex-1 space-y-1">
                    <label
                      htmlFor="reset-acc-password"
                      className="block text-xs font-medium text-[#112218]"
                    >
                      Nova senha para {selectedAccount.fullName}
                    </label>
                    <input
                      id="reset-acc-password"
                      type="password"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      placeholder="Mínimo 4 caracteres"
                      className="w-full min-h-[36px] rounded-lg border border-[#CEDAD3] bg-white px-3 text-xs text-[#112218] focus:border-[#005221] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="min-h-[36px] rounded-lg bg-[#005221] hover:bg-[#00421C] px-3.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Salvar nova senha
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(false)}
                      className="min-h-[36px] rounded-lg border border-[#DCE5DF] bg-white px-3 text-xs font-medium text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}

              {/* Perfil e Atalhos Rápidos */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <label
                    htmlFor="account-role-select"
                    className="font-semibold text-[#00421C]"
                  >
                    Perfil da conta:
                  </label>
                  <select
                    id="account-role-select"
                    value={draftRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as AccountRole;
                      setDraftRole(nextRole);
                      if (
                        nextRole === 'admin' &&
                        !draftPermissions.includes('gerenciar-acesso')
                      ) {
                        setDraftPermissions((prev) =>
                          normalizePermissions([...prev, 'gerenciar-acesso']),
                        );
                      }
                    }}
                    className="rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] px-2.5 py-1.5 text-xs font-medium text-[#112218] focus:border-[#005221] focus:outline-none"
                  >
                    <option value="operator">Operador</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    Object.entries(PERMISSION_PRESETS) as Array<
                      [
                        keyof typeof PERMISSION_PRESETS,
                        (typeof PERMISSION_PRESETS)[keyof typeof PERMISSION_PRESETS],
                      ]
                    >
                  ).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyPreset(key)}
                      className="rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] hover:bg-[#EBF2EE] px-2.5 py-1 text-[11px] font-medium text-[#00421C] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => applyPreset('clear')}
                    className="rounded-lg border border-[#DCE5DF] bg-white hover:bg-[#F6F8F7] px-2.5 py-1 text-[11px] font-medium text-[#5C7366] cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              {/* Seleção Granular de Abas e Módulos */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#00421C]">
                    Abas e módulos visíveis para {selectedAccount.fullName}
                  </h3>
                  <span className="font-mono tabular-nums text-[11px] text-[#5C7366]">
                    {draftPermissions.length} de {ALL_PERMISSION_IDS.length}{' '}
                    liberados
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {PERMISSION_GROUPS.map((group) => {
                    const items = PERMISSION_CATALOG.filter(
                      (item) => item.group === group.name,
                    );
                    const allGroupChecked = group.toggleAllIds
                      ? group.toggleAllIds.every((id) =>
                          draftPermissions.includes(id),
                        )
                      : false;

                    return (
                      <div
                        key={group.name}
                        className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7]/60 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-[#E6EDE8] pb-1.5">
                          <span className="text-xs font-semibold text-[#00421C]">
                            {group.name}
                          </span>
                          {group.toggleAllIds && (
                            <button
                              type="button"
                              onClick={() =>
                                toggleGroupPermissions(group.toggleAllIds!)
                              }
                              className="text-[11px] font-medium text-[#0090DA] hover:underline cursor-pointer"
                            >
                              {allGroupChecked
                                ? 'Desmarcar módulo'
                                : 'Marcar módulo'}
                            </button>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          {items.map((item) => {
                            const checked = draftPermissions.includes(item.id);
                            return (
                              <label
                                key={item.id}
                                className={`flex items-start gap-2.5 rounded-lg px-2 py-1.5 transition-colors cursor-pointer select-none ${
                                  checked
                                    ? 'bg-white border border-[#005221]/25'
                                    : 'hover:bg-white/70 border border-transparent'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(item.id)}
                                  className="mt-0.5 h-4 w-4 rounded border-[#CEDAD3] accent-[#005221] cursor-pointer"
                                />
                                <span className="min-w-0">
                                  <span className="block text-xs font-medium text-[#112218]">
                                    {item.label}
                                  </span>
                                  <span className="block text-[10.5px] text-[#5C7366] leading-snug">
                                    {item.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EEF2EF] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-[11px] text-[#5C7366]">
                  Somente as abas e módulos marcados aparecerão no menu e na
                  tela inicial desta pessoa.
                </p>
                <button
                  type="button"
                  onClick={handleSavePermissionsAndAuthorize}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] hover:bg-[#00421C] px-5 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  <Save className="h-4 w-4 text-[#F47900]" />
                  <span>
                    {selectedAccount.status === 'pending'
                      ? 'Autorizar e salvar acesso'
                      : 'Salvar permissões de acesso'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
