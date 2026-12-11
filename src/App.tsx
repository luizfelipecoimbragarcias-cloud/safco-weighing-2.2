import { useEffect, useState } from 'react';
import { HomeScreen } from './components/HomeScreen';
import { LoginScreen } from './components/LoginScreen';
import { RomaneioQrDetailsView } from './components/RomaneioQrDetailsView';
import {
  LogoutReason,
  MidnightAutoSaveInfo,
  UserAccount,
  UserSession,
} from './types/auth';
import { RomaneioRecord } from './types/romaneio';
import {
  ACCOUNTS_STORAGE_KEY,
  getLocalDateKey,
  hasCrossedMidnight,
  LAST_MIDNIGHT_SAVE_KEY,
  normalizePermissions,
  SESSION_STORAGE_KEY,
} from './utils/accessControl';
import {
  hydrateMissingFromIdbVault,
  removeStorageAndMirror,
  saveStorageAndMirror,
  syncAllStorageKeysToMirror,
} from './utils/storageVault';
import { decodeRomaneioFromQr } from './utils/romaneioQr';

function readInitialQrRecord(): RomaneioRecord | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const r = params.get('r');
    if (!r) return null;
    return decodeRomaneioFromQr(r);
  } catch {
    return null;
  }
}

function loadSavedAccounts(): UserAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<UserAccount>[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Partial<UserAccount> => Boolean(item && item.id))
      .map((item) => ({
        id: String(item.id),
        fullName: String(item.fullName || item.username || 'Usuário'),
        username: String(item.username || ''),
        department: String(item.department || ''),
        passwordSalt: String(item.passwordSalt || ''),
        passwordHash: String(item.passwordHash || ''),
        role: item.role === 'admin' ? 'admin' : 'operator',
        status:
          item.status === 'authorized' || item.status === 'blocked'
            ? item.status
            : 'pending',
        permissions: normalizePermissions(
          Array.isArray(item.permissions) ? item.permissions : [],
        ),
        createdAt: String(item.createdAt || new Date().toISOString()),
        authorizedAt: item.authorizedAt,
        authorizedBy: item.authorizedBy,
        updatedAt: String(item.updatedAt || new Date().toISOString()),
      }));
  } catch {
    return [];
  }
}

function loadLastMidnightSave(): MidnightAutoSaveInfo | null {
  try {
    const raw = window.localStorage.getItem(LAST_MIDNIGHT_SAVE_KEY);
    return raw ? (JSON.parse(raw) as MidnightAutoSaveInfo) : null;
  } catch {
    return null;
  }
}

function readInitialAuthState(accounts: UserAccount[]): {
  session: UserSession | null;
  logoutReason: LogoutReason | null;
  midnightInfo: MidnightAutoSaveInfo | null;
} {
  const existingMidnight = loadLastMidnightSave();
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return {
        session: null,
        logoutReason: null,
        midnightInfo: existingMidnight,
      };
    }

    const parsed = JSON.parse(raw) as Partial<UserSession>;
    if (!parsed || !parsed.accountId || !parsed.username) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return {
        session: null,
        logoutReason: null,
        midnightInfo: existingMidnight,
      };
    }

    const sessionDate =
      typeof parsed.sessionDate === 'string' ? parsed.sessionDate : '';
    const now = new Date();
    if (hasCrossedMidnight(sessionDate, now)) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      const savedInfo: MidnightAutoSaveInfo = {
        savedAt: now.toISOString(),
        previousDate: sessionDate || getLocalDateKey(now),
        username: parsed.username,
        counts: {
          romaneios: 0,
          tares: 0,
          producers: 0,
          varieties: 0,
          discardControls: 0,
          accounts: accounts.length,
        },
      };
      try {
        window.localStorage.setItem(
          LAST_MIDNIGHT_SAVE_KEY,
          JSON.stringify(savedInfo),
        );
      } catch {
        // Ignore storage write errors
      }
      return {
        session: null,
        logoutReason: 'midnight',
        midnightInfo: savedInfo,
      };
    }

    const matchingAccount = accounts.find((a) => a.id === parsed.accountId);
    if (!matchingAccount || matchingAccount.status !== 'authorized') {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return {
        session: null,
        logoutReason: matchingAccount ? 'revoked' : null,
        midnightInfo: existingMidnight,
      };
    }

    return {
      session: {
        accountId: matchingAccount.id,
        username: matchingAccount.username,
        fullName: matchingAccount.fullName,
        role: matchingAccount.role,
        loginTime: parsed.loginTime || '00:00:00',
        sessionDate,
        rememberMe: Boolean(parsed.rememberMe),
        permissions: normalizePermissions(matchingAccount.permissions),
      },
      logoutReason: null,
      midnightInfo: existingMidnight,
    };
  } catch {
    return {
      session: null,
      logoutReason: null,
      midnightInfo: existingMidnight,
    };
  }
}

export default function App() {
  const [qrRecord, setQrRecord] = useState<RomaneioRecord | null>(() =>
    readInitialQrRecord(),
  );
  const [accounts, setAccounts] = useState<UserAccount[]>(() =>
    loadSavedAccounts(),
  );

  const [initialAuth] = useState(() => readInitialAuthState(accounts));
  const [session, setSession] = useState<UserSession | null>(
    initialAuth.session,
  );
  const [logoutReason, setLogoutReason] = useState<LogoutReason | null>(
    initialAuth.logoutReason,
  );
  const [lastMidnightSave, setLastMidnightSave] =
    useState<MidnightAutoSaveInfo | null>(initialAuth.midnightInfo);

  const [vaultSyncTick, setVaultSyncTick] = useState(0);

  // Hidrata do IndexedDB caso localStorage tenha sido limpo e garante persistência ao fechar/atualizar
  useEffect(() => {
    let active = true;
    if (initialAuth.logoutReason === 'midnight') {
      removeStorageAndMirror(SESSION_STORAGE_KEY);
      if (initialAuth.midnightInfo) {
        saveStorageAndMirror(
          LAST_MIDNIGHT_SAVE_KEY,
          JSON.stringify(initialAuth.midnightInfo),
        );
      }
    }

    void hydrateMissingFromIdbVault().then((restored) => {
      if (!active || !restored) return;
      const hydratedAccounts = loadSavedAccounts();
      setAccounts(hydratedAccounts);
      const authState = readInitialAuthState(hydratedAccounts);
      setSession(authState.session);
      setLogoutReason(authState.logoutReason);
      setLastMidnightSave(authState.midnightInfo);
      setVaultSyncTick((n) => n + 1);
    });

    const flushVault = () => {
      syncAllStorageKeysToMirror();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushVault();
      }
    };

    window.addEventListener('beforeunload', flushVault);
    window.addEventListener('pagehide', flushVault);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.removeEventListener('beforeunload', flushVault);
      window.removeEventListener('pagehide', flushVault);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (session && session.rememberMe) {
      saveStorageAndMirror(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      removeStorageAndMirror(SESSION_STORAGE_KEY);
    }
  }, [session]);

  const handleSaveAccounts = (nextAccounts: UserAccount[]) => {
    setAccounts(nextAccounts);
    saveStorageAndMirror(ACCOUNTS_STORAGE_KEY, JSON.stringify(nextAccounts));
  };

  const handleLogin = (newSession: UserSession) => {
    setLogoutReason(null);
    setSession(newSession);
  };

  const handleLogout = (
    reason: LogoutReason = 'manual',
    midnightInfo?: MidnightAutoSaveInfo,
  ) => {
    setSession(null);
    setLogoutReason(reason === 'manual' ? null : reason);
    if (midnightInfo) {
      setLastMidnightSave(midnightInfo);
      saveStorageAndMirror(
        LAST_MIDNIGHT_SAVE_KEY,
        JSON.stringify(midnightInfo),
      );
    }
    removeStorageAndMirror(SESSION_STORAGE_KEY);
    syncAllStorageKeysToMirror();
  };

  const handleBackupRestored = () => {
    const nextAccounts = loadSavedAccounts();
    setAccounts(nextAccounts);
    setLastMidnightSave(loadLastMidnightSave());
    setVaultSyncTick((n) => n + 1);
  };

  const handleBackFromQr = () => {
    setQrRecord(null);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('r')) {
        url.searchParams.delete('r');
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    } catch {
      // Ignore history errors
    }
  };

  if (qrRecord) {
    return (
      <RomaneioQrDetailsView
        record={qrRecord}
        onBackToApp={handleBackFromQr}
      />
    );
  }

  if (!session) {
    return (
      <LoginScreen
        accounts={accounts}
        logoutReason={logoutReason}
        lastMidnightSave={lastMidnightSave}
        onSaveAccounts={handleSaveAccounts}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <HomeScreen
      key={`home-vault-${vaultSyncTick}`}
      session={session}
      accounts={accounts}
      lastMidnightSave={lastMidnightSave}
      onSaveAccounts={handleSaveAccounts}
      onBackupRestored={handleBackupRestored}
      onLogout={handleLogout}
      onPreviewQrPage={(record) => setQrRecord(record)}
    />
  );
}
