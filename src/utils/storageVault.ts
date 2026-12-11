import { UserAccount } from '../types/auth';
import { normalizeUsername } from './accessControl';

export const RECENT_USERS_STORAGE_KEY = 'safco_weighing_recent_users';
export const MANUAL_DRAFT_STORAGE_KEY = 'safco_weighing_pesagem_manual_draft';
export const DISCARD_DRAFT_STORAGE_KEY = 'safco_weighing_discard_draft';
export const ACTIVE_SECTION_STORAGE_KEY = 'safco_weighing_active_section';

export const SAFCO_VAULT_KEYS = [
  'safco_weighing_accounts',
  'safco_weighing_session',
  RECENT_USERS_STORAGE_KEY,
  'safco_weighing_last_midnight_save',
  'safco_weighing_taras',
  'safco_weighing_producers',
  'safco_weighing_varieties',
  'safco_weighing_saved_romaneios',
  'safco_weighing_active_romaneio',
  MANUAL_DRAFT_STORAGE_KEY,
  'safco_weighing_discard_controls',
  'safco_weighing_discard_tara_config',
  DISCARD_DRAFT_STORAGE_KEY,
  ACTIVE_SECTION_STORAGE_KEY,
  'safco_weighing_qr_mode',
  'safco_weighing_qr_base_url',
] as const;

export const SAFCO_BACKUP_DATA_KEYS = SAFCO_VAULT_KEYS.filter(
  (k) => k !== 'safco_weighing_session' && k !== ACTIVE_SECTION_STORAGE_KEY,
);

const IDB_NAME = 'safco_weighing_vault_db';
const IDB_STORE = 'kv_backup';
const IDB_VERSION = 1;

export interface RecentUserHint {
  username: string;
  fullName: string;
  department: string;
  lastUsedAt: string;
}

export interface PcBackupPayload {
  app: 'SAFCO WEIGHING';
  version: 1;
  exportedAt: string;
  data: Record<string, string>;
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeIdbMirror(key: string, value: string | null): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      if (value === null) {
        store.delete(key);
      } else {
        store.put(value, key);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function readAllIdbMirror(): Promise<Record<string, string>> {
  const db = await openVaultDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const out: Record<string, string> = {};
      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        const keys = keysReq.result;
        if (!keys || keys.length === 0) {
          db.close();
          resolve(out);
          return;
        }
        let remaining = keys.length;
        for (const k of keys) {
          const getReq = store.get(k);
          getReq.onsuccess = () => {
            if (typeof getReq.result === 'string') {
              out[String(k)] = getReq.result;
            }
            remaining -= 1;
            if (remaining === 0) {
              db.close();
              resolve(out);
            }
          };
          getReq.onerror = () => {
            remaining -= 1;
            if (remaining === 0) {
              db.close();
              resolve(out);
            }
          };
        }
      };
      keysReq.onerror = () => {
        db.close();
        resolve({});
      };
    } catch {
      db.close();
      resolve({});
    }
  });
}

export function saveStorageAndMirror(key: string, rawValue: string): void {
  try {
    window.localStorage.setItem(key, rawValue);
  } catch {
    // Ignore storage write errors
  }
  void writeIdbMirror(key, rawValue);
}

export function removeStorageAndMirror(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage remove errors
  }
  void writeIdbMirror(key, null);
}

export function syncAllStorageKeysToMirror(): void {
  if (typeof window === 'undefined') return;
  for (const key of SAFCO_VAULT_KEYS) {
    try {
      const val = window.localStorage.getItem(key);
      if (val !== null) {
        void writeIdbMirror(key, val);
      }
    } catch {
      // Ignore individual read error
    }
  }
}

export async function hydrateMissingFromIdbVault(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      void navigator.storage.persist().catch(() => undefined);
    }
  } catch {
    // Ignore persist API rejection
  }

  const mirror = await readAllIdbMirror();
  let restoredAny = false;
  for (const key of SAFCO_VAULT_KEYS) {
    try {
      const current = window.localStorage.getItem(key);
      if (current === null && typeof mirror[key] === 'string') {
        window.localStorage.setItem(key, mirror[key]);
        restoredAny = true;
      } else if (current !== null && mirror[key] !== current) {
        void writeIdbMirror(key, current);
      }
    } catch {
      // Ignore storage error
    }
  }
  return restoredAny;
}

export function loadRecentUsers(): RecentUserHint[] {
  try {
    const raw = window.localStorage.getItem(RECENT_USERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<RecentUserHint>[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((u): u is Partial<RecentUserHint> => Boolean(u && u.username))
      .map((u) => ({
        username: String(u.username),
        fullName: String(u.fullName || u.username),
        department: String(u.department || ''),
        lastUsedAt: String(u.lastUsedAt || ''),
      }));
  } catch {
    return [];
  }
}

export function upsertRecentUserList(
  existing: ReadonlyArray<RecentUserHint>,
  entry: RecentUserHint,
  maxItems: number = 25,
): RecentUserHint[] {
  const norm = normalizeUsername(entry.username);
  if (!norm) return [...existing];
  const filtered = existing.filter(
    (item) => normalizeUsername(item.username) !== norm,
  );
  return [entry, ...filtered].slice(0, maxItems);
}

export function recordRecentUser(entry: {
  username: string;
  fullName: string;
  department?: string;
  lastUsedAt?: string;
}): RecentUserHint[] {
  const next = upsertRecentUserList(loadRecentUsers(), {
    username: entry.username.trim(),
    fullName: entry.fullName.trim() || entry.username.trim(),
    department: (entry.department ?? '').trim(),
    lastUsedAt: entry.lastUsedAt ?? new Date().toISOString(),
  });
  saveStorageAndMirror(RECENT_USERS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function buildSelectableUserHints(
  recentUsers: ReadonlyArray<RecentUserHint>,
  accounts: ReadonlyArray<UserAccount>,
  query: string = '',
): RecentUserHint[] {
  const authorizedByNorm = new Map<string, UserAccount>();
  for (const acc of accounts) {
    if (acc.status === 'authorized') {
      authorizedByNorm.set(normalizeUsername(acc.username), acc);
    }
  }

  // Apenas usuários que já usaram (e continuam autorizados) aparecem em ordem recente
  const result: RecentUserHint[] = [];
  const seen = new Set<string>();

  for (const item of recentUsers) {
    const norm = normalizeUsername(item.username);
    const liveAcc = authorizedByNorm.get(norm);
    if (!liveAcc || seen.has(norm)) continue;
    seen.add(norm);
    result.push({
      username: liveAcc.username,
      fullName: liveAcc.fullName,
      department: liveAcc.department,
      lastUsedAt: item.lastUsedAt,
    });
  }

  const q = query.trim().toLowerCase();
  if (!q) return result;
  return result.filter(
    (u) =>
      u.fullName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.department.toLowerCase().includes(q),
  );
}

export function buildPcBackupPayload(
  readItem: (key: string) => string | null = (k) =>
    window.localStorage.getItem(k),
): PcBackupPayload {
  const data: Record<string, string> = {};
  for (const key of SAFCO_BACKUP_DATA_KEYS) {
    const val = readItem(key);
    if (val !== null) {
      data[key] = val;
    }
  }
  return {
    app: 'SAFCO WEIGHING',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function parseAndValidateBackupPayload(
  rawJson: string,
):
  | {
      ok: true;
      payload: PcBackupPayload;
      restoredKeysCount: number;
    }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<PcBackupPayload>;
    if (
      !parsed ||
      parsed.app !== 'SAFCO WEIGHING' ||
      !parsed.data ||
      typeof parsed.data !== 'object'
    ) {
      return {
        ok: false,
        error:
          'Arquivo inválido. Selecione um backup .json gerado pelo SAFCO WEIGHING.',
      };
    }

    const allowedKeys = new Set<string>(SAFCO_BACKUP_DATA_KEYS);
    const sanitizedData: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed.data)) {
      if (allowedKeys.has(k) && typeof v === 'string') {
        sanitizedData[k] = v;
      }
    }

    const keysCount = Object.keys(sanitizedData).length;
    if (keysCount === 0) {
      return {
        ok: false,
        error: 'O arquivo de backup selecionado não contém registros válidos.',
      };
    }

    return {
      ok: true,
      payload: {
        app: 'SAFCO WEIGHING',
        version: 1,
        exportedAt:
          typeof parsed.exportedAt === 'string'
            ? parsed.exportedAt
            : new Date().toISOString(),
        data: sanitizedData,
      },
      restoredKeysCount: keysCount,
    };
  } catch {
    return {
      ok: false,
      error: 'Não foi possível ler o arquivo JSON de backup.',
    };
  }
}

export function applyPcBackupToStorage(payload: PcBackupPayload): void {
  for (const [key, value] of Object.entries(payload.data)) {
    saveStorageAndMirror(key, value);
  }
}

export function downloadPcBackupFile(payload: PcBackupPayload): void {
  const datePart = payload.exportedAt.slice(0, 10) || 'backup';
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `safco-weighing-backup-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
