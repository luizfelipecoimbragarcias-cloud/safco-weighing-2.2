export type AppPermissionId =
  | 'home'
  | 'pesagem-romaneio'
  | 'pesagem-manual'
  | 'relatorios-romaneios'
  | 'tara'
  | 'ajuda'
  | 'controle-descarte'
  | 'cadastro-produtor'
  | 'cadastro-variedade'
  | 'gerenciar-acesso'
  | 'configuracoes'
  | 'sobre';

export type AccountRole = 'admin' | 'operator';

export type AccountStatus = 'pending' | 'authorized' | 'blocked';

export interface UserAccount {
  id: string;
  fullName: string;
  username: string;
  department: string;
  passwordSalt: string;
  passwordHash: string;
  role: AccountRole;
  status: AccountStatus;
  permissions: AppPermissionId[];
  createdAt: string;
  authorizedAt?: string;
  authorizedBy?: string;
  updatedAt: string;
}

export interface UserSession {
  accountId: string;
  username: string;
  fullName: string;
  role: AccountRole;
  loginTime: string;
  sessionDate: string;
  rememberMe: boolean;
  permissions: AppPermissionId[];
}

export type LogoutReason = 'manual' | 'midnight' | 'revoked';

export interface MidnightAutoSaveInfo {
  savedAt: string;
  previousDate: string;
  username: string;
  counts: {
    romaneios: number;
    tares: number;
    producers: number;
    varieties: number;
    discardControls: number;
    accounts: number;
  };
}
