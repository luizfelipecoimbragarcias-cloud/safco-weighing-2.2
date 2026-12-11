import {
  AccountRole,
  AccountStatus,
  AppPermissionId,
  UserAccount,
  UserSession,
} from '../types/auth';

export const ACCOUNTS_STORAGE_KEY = 'safco_weighing_accounts';
export const SESSION_STORAGE_KEY = 'safco_weighing_session';
export const LAST_MIDNIGHT_SAVE_KEY = 'safco_weighing_last_midnight_save';
export const LAST_ACTIVITY_STORAGE_KEY = 'safco_weighing_last_activity_at';
export const IDLE_HOME_TIMEOUT_MS = 30 * 60 * 1000;

export const RECEBIMENTO_PERMISSION_IDS: AppPermissionId[] = [
  'pesagem-romaneio',
  'pesagem-manual',
  'relatorios-romaneios',
  'tara',
  'ajuda',
];

export const CADASTRO_PERMISSION_IDS: AppPermissionId[] = [
  'cadastro-produtor',
  'cadastro-variedade',
];

export const ALL_PERMISSION_IDS: AppPermissionId[] = [
  'home',
  'pesagem-romaneio',
  'pesagem-manual',
  'relatorios-romaneios',
  'tara',
  'ajuda',
  'controle-descarte',
  'cadastro-produtor',
  'cadastro-variedade',
  'gerenciar-acesso',
  'configuracoes',
  'sobre',
];

export interface PermissionItemMeta {
  id: AppPermissionId;
  label: string;
  group: 'Principal' | 'Recebimento da fruta' | 'Operação' | 'Cadastro' | 'Sistema';
  description: string;
}

export const PERMISSION_CATALOG: PermissionItemMeta[] = [
  {
    id: 'home',
    label: 'Tela Inicial',
    group: 'Principal',
    description: 'Painel inicial com atalhos dos módulos liberados.',
  },
  {
    id: 'pesagem-romaneio',
    label: 'Pesagem de romaneio',
    group: 'Recebimento da fruta',
    description: 'Pesagem palete a palete com balança e etiqueta.',
  },
  {
    id: 'pesagem-manual',
    label: 'Pesagem manual de romaneio',
    group: 'Recebimento da fruta',
    description: 'Lançamento manual direto do romaneio.',
  },
  {
    id: 'relatorios-romaneios',
    label: 'Relatórios de romaneios',
    group: 'Recebimento da fruta',
    description: 'Consulta, edição, PDF e QR Code de romaneios.',
  },
  {
    id: 'tara',
    label: 'Tara',
    group: 'Recebimento da fruta',
    description: 'Cadastro de taras de palete e caixas.',
  },
  {
    id: 'ajuda',
    label: 'Ajuda',
    group: 'Recebimento da fruta',
    description: 'Guia operacional do recebimento.',
  },
  {
    id: 'controle-descarte',
    label: 'Controle de descarte',
    group: 'Operação',
    description: 'Lançamento de paletes de descarte e aproveitamento.',
  },
  {
    id: 'cadastro-produtor',
    label: 'Cadastro de produtor',
    group: 'Cadastro',
    description: 'Inclusão e edição de produtores.',
  },
  {
    id: 'cadastro-variedade',
    label: 'Cadastro de variedade',
    group: 'Cadastro',
    description: 'Inclusão e edição de variedades.',
  },
  {
    id: 'gerenciar-acesso',
    label: 'Gerenciar Acesso',
    group: 'Sistema',
    description: 'Autorizar contas e definir abas/módulos por pessoa.',
  },
  {
    id: 'configuracoes',
    label: 'Configurações',
    group: 'Sistema',
    description: 'Configuração de QR Code e preferências do sistema.',
  },
  {
    id: 'sobre',
    label: 'Sobre o Sistema',
    group: 'Sistema',
    description: 'Informações institucionais do sistema.',
  },
];

export const PERMISSION_PRESETS: Record<
  'all' | 'recebimento' | 'pesagem_only' | 'descarte_only',
  { label: string; permissions: AppPermissionId[] }
> = {
  all: {
    label: 'Acesso completo',
    permissions: [...ALL_PERMISSION_IDS],
  },
  recebimento: {
    label: 'Recebimento + Cadastro',
    permissions: [
      'home',
      'pesagem-romaneio',
      'pesagem-manual',
      'relatorios-romaneios',
      'tara',
      'ajuda',
      'cadastro-produtor',
      'cadastro-variedade',
    ],
  },
  pesagem_only: {
    label: 'Somente Pesagem',
    permissions: ['home', 'pesagem-romaneio', 'pesagem-manual', 'tara'],
  },
  descarte_only: {
    label: 'Somente Descarte',
    permissions: ['home', 'controle-descarte'],
  },
};

export type ActiveSectionId =
  | AppPermissionId
  | 'recebimento'
  | 'cadastro';

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizePermissions(
  input: ReadonlyArray<string>,
): AppPermissionId[] {
  const validSet = new Set<AppPermissionId>();
  for (const item of input) {
    if ((ALL_PERMISSION_IDS as ReadonlyArray<string>).includes(item)) {
      validSet.add(item as AppPermissionId);
    }
  }
  return ALL_PERMISSION_IDS.filter((id) => validSet.has(id));
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function hasCrossedMidnight(
  sessionDate: string,
  now: Date = new Date(),
): boolean {
  if (!sessionDate) return true;
  return sessionDate !== getLocalDateKey(now);
}

export function getMsUntilNextMidnight(now: Date = new Date()): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    50,
  );
  return Math.max(100, nextMidnight.getTime() - now.getTime());
}

export function hasIdleTimeoutElapsed(
  lastActivityAtMs: number,
  nowMs: number = Date.now(),
  timeoutMs: number = IDLE_HOME_TIMEOUT_MS,
): boolean {
  if (!Number.isFinite(lastActivityAtMs) || !Number.isFinite(nowMs)) {
    return false;
  }
  return nowMs - lastActivityAtMs >= timeoutMs;
}

/**
 * Pure-JS SHA-256 so salted password hashing works identically on HTTPS,
 * localhost, local LAN HTTP IPs, and Node test runners without relying on
 * browser Secure Context availability.
 */
function sha256Hex(message: string): string {
  const utf8 = unescape(encodeURIComponent(message));
  const bytes: number[] = [];
  for (let i = 0; i < utf8.length; i += 1) {
    bytes.push(utf8.charCodeAt(i));
  }

  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) {
    bytes.push(0x00);
  }
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  bytes.push(
    (highBits >>> 24) & 0xff,
    (highBits >>> 16) & 0xff,
    (highBits >>> 8) & 0xff,
    highBits & 0xff,
    (lowBits >>> 24) & 0xff,
    (lowBits >>> 16) & 0xff,
    (lowBits >>> 8) & 0xff,
    lowBits & 0xff,
  );

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];

  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  const w = new Array<number>(64);
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      const idx = offset + i * 4;
      w[i] =
        ((bytes[idx] << 24) |
          (bytes[idx + 1] << 16) |
          (bytes[idx + 2] << 8) |
          bytes[idx + 3]) >>>
        0;
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 =
        rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 =
        rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map((v) => v.toString(16).padStart(8, '0')).join('');
}

export function generateSalt(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const arr = new Uint8Array(12);
    globalThis.crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

export function hashPasswordWithSalt(password: string, salt: string): string {
  return sha256Hex(`${salt}:${password}`);
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string,
): boolean {
  if (!salt || !expectedHash) return false;
  return hashPasswordWithSalt(password, salt) === expectedHash;
}

export function createUserAccount(
  existingAccounts: ReadonlyArray<UserAccount>,
  params: {
    id?: string;
    fullName: string;
    username: string;
    department?: string;
    password: string;
    role?: AccountRole;
    status?: AccountStatus;
    permissions?: ReadonlyArray<AppPermissionId>;
    authorizedBy?: string;
    nowIso?: string;
  },
): { ok: true; account: UserAccount } | { ok: false; error: string } {
  const fullName = params.fullName.trim();
  const displayUsername = params.username.trim();
  const normUsername = normalizeUsername(displayUsername);
  const department = (params.department ?? '').trim();

  if (fullName.length < 2) {
    return { ok: false, error: 'Informe o nome completo da pessoa.' };
  }

  if (normUsername.length < 3 || /\s/.test(normUsername)) {
    return {
      ok: false,
      error:
        'O usuário ou matrícula deve ter ao menos 3 caracteres e não conter espaços.',
    };
  }

  if (params.password.trim().length < 4) {
    return {
      ok: false,
      error: 'A senha deve ter pelo menos 4 caracteres.',
    };
  }

  const duplicate = existingAccounts.some(
    (acc) => normalizeUsername(acc.username) === normUsername,
  );
  if (duplicate) {
    return {
      ok: false,
      error: `Já existe uma conta cadastrada com o usuário "${displayUsername}".`,
    };
  }

  const nowIso = params.nowIso ?? new Date().toISOString();
  const salt = generateSalt();
  const role: AccountRole = params.role ?? 'operator';
  const status: AccountStatus = params.status ?? 'pending';
  const permissions = normalizePermissions(params.permissions ?? []);

  const account: UserAccount = {
    id:
      params.id ??
      `acc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fullName,
    username: displayUsername,
    department,
    passwordSalt: salt,
    passwordHash: hashPasswordWithSalt(params.password, salt),
    role,
    status,
    permissions,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...(status === 'authorized'
      ? {
          authorizedAt: nowIso,
          authorizedBy: params.authorizedBy ?? 'Sistema',
        }
      : {}),
  };

  return { ok: true, account };
}

export function authenticateUserAccount(
  accounts: ReadonlyArray<UserAccount>,
  rawUsername: string,
  password: string,
): { ok: true; account: UserAccount } | { ok: false; error: string } {
  const norm = normalizeUsername(rawUsername);
  if (!norm || !password.trim()) {
    return {
      ok: false,
      error: 'Informe seu usuário e senha para acessar o sistema.',
    };
  }

  const found = accounts.find((acc) => normalizeUsername(acc.username) === norm);
  if (!found || !verifyPassword(password, found.passwordSalt, found.passwordHash)) {
    return { ok: false, error: 'Usuário ou senha inválidos.' };
  }

  if (found.status === 'pending') {
    return {
      ok: false,
      error:
        'Esta conta foi criada e aguarda autorização de um administrador na aba Gerenciar Acesso.',
    };
  }

  if (found.status === 'blocked') {
    return {
      ok: false,
      error:
        'O acesso desta conta está bloqueado. Procure o administrador do sistema.',
    };
  }

  if (found.permissions.length === 0) {
    return {
      ok: false,
      error:
        'Sua conta está autorizada, mas ainda não possui abas ou módulos liberados. Peça ao administrador para definir seu acesso.',
    };
  }

  return { ok: true, account: found };
}

export function countActiveAdmins(
  accounts: ReadonlyArray<UserAccount>,
  excludeAccountId?: string,
): number {
  return accounts.filter(
    (acc) =>
      acc.id !== excludeAccountId &&
      acc.status === 'authorized' &&
      acc.role === 'admin' &&
      acc.permissions.includes('gerenciar-acesso'),
  ).length;
}

export function authorizeAndConfigureAccount(
  accounts: ReadonlyArray<UserAccount>,
  params: {
    accountId: string;
    permissions: ReadonlyArray<AppPermissionId>;
    role: AccountRole;
    authorizedBy: string;
    actorAccountId?: string;
    nowIso?: string;
  },
): { ok: true; accounts: UserAccount[] } | { ok: false; error: string } {
  const target = accounts.find((acc) => acc.id === params.accountId);
  if (!target) {
    return { ok: false, error: 'Conta não encontrada.' };
  }

  let nextPermissions = normalizePermissions(params.permissions);
  if (params.role === 'admin' && !nextPermissions.includes('gerenciar-acesso')) {
    nextPermissions = normalizePermissions([
      ...nextPermissions,
      'gerenciar-acesso',
    ]);
  }

  const wouldLoseAdminPanel =
    target.role === 'admin' &&
    target.status === 'authorized' &&
    target.permissions.includes('gerenciar-acesso') &&
    (params.role !== 'admin' || !nextPermissions.includes('gerenciar-acesso'));

  if (wouldLoseAdminPanel && countActiveAdmins(accounts, target.id) === 0) {
    return {
      ok: false,
      error:
        'Deve permanecer pelo menos um administrador autorizado com acesso à aba Gerenciar Acesso.',
    };
  }

  if (params.actorAccountId === target.id && nextPermissions.length === 0) {
    return {
      ok: false,
      error: 'Você não pode remover todas as permissões da sua própria conta.',
    };
  }

  const nowIso = params.nowIso ?? new Date().toISOString();
  const nextAccounts = accounts.map((acc) =>
    acc.id === target.id
      ? {
          ...acc,
          role: params.role,
          status: 'authorized' as const,
          permissions: nextPermissions,
          authorizedAt: acc.authorizedAt ?? nowIso,
          authorizedBy: acc.authorizedBy ?? params.authorizedBy,
          updatedAt: nowIso,
        }
      : acc,
  );

  return { ok: true, accounts: nextAccounts };
}

export function updateAccountStatus(
  accounts: ReadonlyArray<UserAccount>,
  params: {
    accountId: string;
    status: AccountStatus;
    actorAccountId?: string;
    authorizedBy?: string;
    nowIso?: string;
  },
): { ok: true; accounts: UserAccount[] } | { ok: false; error: string } {
  const target = accounts.find((acc) => acc.id === params.accountId);
  if (!target) {
    return { ok: false, error: 'Conta não encontrada.' };
  }

  if (
    params.actorAccountId &&
    params.actorAccountId === target.id &&
    params.status !== 'authorized'
  ) {
    return {
      ok: false,
      error: 'Você não pode bloquear ou desautorizar a própria conta em uso.',
    };
  }

  if (
    target.role === 'admin' &&
    target.status === 'authorized' &&
    target.permissions.includes('gerenciar-acesso') &&
    params.status !== 'authorized' &&
    countActiveAdmins(accounts, target.id) === 0
  ) {
    return {
      ok: false,
      error: 'Não é possível bloquear o único administrador ativo do sistema.',
    };
  }

  const nowIso = params.nowIso ?? new Date().toISOString();
  const nextAccounts = accounts.map((acc) =>
    acc.id === target.id
      ? {
          ...acc,
          status: params.status,
          updatedAt: nowIso,
          ...(params.status === 'authorized'
            ? {
                authorizedAt: acc.authorizedAt ?? nowIso,
                authorizedBy: acc.authorizedBy ?? params.authorizedBy ?? 'Sistema',
              }
            : {}),
        }
      : acc,
  );

  return { ok: true, accounts: nextAccounts };
}

export function removeUserAccount(
  accounts: ReadonlyArray<UserAccount>,
  accountId: string,
  actorAccountId?: string,
): { ok: true; accounts: UserAccount[] } | { ok: false; error: string } {
  const target = accounts.find((acc) => acc.id === accountId);
  if (!target) {
    return { ok: false, error: 'Conta não encontrada.' };
  }

  if (actorAccountId && actorAccountId === target.id) {
    return {
      ok: false,
      error: 'Você não pode excluir a própria conta enquanto estiver conectado.',
    };
  }

  if (
    target.role === 'admin' &&
    target.status === 'authorized' &&
    target.permissions.includes('gerenciar-acesso') &&
    countActiveAdmins(accounts, target.id) === 0
  ) {
    return {
      ok: false,
      error: 'Não é possível excluir o único administrador ativo do sistema.',
    };
  }

  return {
    ok: true,
    accounts: accounts.filter((acc) => acc.id !== accountId),
  };
}

export function resetAccountPassword(
  accounts: ReadonlyArray<UserAccount>,
  accountId: string,
  newPassword: string,
  nowIso: string = new Date().toISOString(),
): { ok: true; accounts: UserAccount[] } | { ok: false; error: string } {
  if (newPassword.trim().length < 4) {
    return {
      ok: false,
      error: 'A nova senha deve ter pelo menos 4 caracteres.',
    };
  }

  const target = accounts.find((acc) => acc.id === accountId);
  if (!target) {
    return { ok: false, error: 'Conta não encontrada.' };
  }

  const salt = generateSalt();
  return {
    ok: true,
    accounts: accounts.map((acc) =>
      acc.id === accountId
        ? {
            ...acc,
            passwordSalt: salt,
            passwordHash: hashPasswordWithSalt(newPassword, salt),
            updatedAt: nowIso,
          }
        : acc,
    ),
  };
}

export function canAccessSection(
  permissions: ReadonlyArray<AppPermissionId>,
  section: ActiveSectionId,
): boolean {
  if (section === 'recebimento') {
    return RECEBIMENTO_PERMISSION_IDS.some((id) => permissions.includes(id));
  }
  if (section === 'cadastro') {
    return CADASTRO_PERMISSION_IDS.some((id) => permissions.includes(id));
  }
  return permissions.includes(section);
}

export function getFirstPermittedSection(
  permissions: ReadonlyArray<AppPermissionId>,
): ActiveSectionId | null {
  if (permissions.includes('home')) return 'home';
  const ordered: ActiveSectionId[] = [
    ...RECEBIMENTO_PERMISSION_IDS,
    'controle-descarte',
    ...CADASTRO_PERMISSION_IDS,
    'gerenciar-acesso',
    'configuracoes',
    'sobre',
  ];
  for (const candidate of ordered) {
    if (canAccessSection(permissions, candidate)) {
      return candidate;
    }
  }
  return null;
}

export function buildSessionFromAccount(
  account: UserAccount,
  rememberMe: boolean,
  now: Date = new Date(),
): UserSession {
  return {
    accountId: account.id,
    username: account.username,
    fullName: account.fullName,
    role: account.role,
    loginTime: now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    sessionDate: getLocalDateKey(now),
    rememberMe,
    permissions: normalizePermissions(account.permissions),
  };
}
