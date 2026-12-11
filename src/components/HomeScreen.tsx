import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardEdit,
  FileBarChart2,
  FolderPlus,
  HelpCircle,
  Home,
  Info,
  Layers,
  LogOut,
  Menu,
  PackageCheck,
  PackageMinus,
  Scale,
  Settings,
  ShieldCheck,
  Sprout,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AjudaView } from './AjudaView';
import { BrandLogo } from './BrandLogo';
import { CadastroProdutorView } from './CadastroProdutorView';
import { CadastroVariedadeView } from './CadastroVariedadeView';
import { ConfiguracoesView } from './ConfiguracoesView';
import { ControleDescarteView } from './ControleDescarteView';
import { GerenciarAcessoView } from './GerenciarAcessoView';
import { PesagemManualView } from './PesagemManualView';
import { PesagemRomaneioView } from './PesagemRomaneioView';
import { RelatoriosRomaneiosView } from './RelatoriosRomaneiosView';
import { SobreSistemaView } from './SobreSistemaView';
import { TaraView } from './TaraView';
import {
  LogoutReason,
  MidnightAutoSaveInfo,
  UserAccount,
  UserSession,
} from '../types/auth';
import { DiscardControlRecord } from '../types/discard';
import {
  ProducerItem,
  RomaneioRecord,
  TareItem,
  VarietyItem,
} from '../types/romaneio';
import {
  ACCOUNTS_STORAGE_KEY,
  ActiveSectionId,
  canAccessSection,
  getFirstPermittedSection,
  getMsUntilNextMidnight,
  hasCrossedMidnight,
  hasIdleTimeoutElapsed,
  IDLE_HOME_TIMEOUT_MS,
  LAST_ACTIVITY_STORAGE_KEY,
  normalizePermissions,
} from '../utils/accessControl';
import { normalizeDiscardEntry } from '../utils/discardControl';
import {
  ACTIVE_SECTION_STORAGE_KEY,
  saveStorageAndMirror,
  syncAllStorageKeysToMirror,
} from '../utils/storageVault';

interface HomeScreenProps {
  session: UserSession;
  accounts: UserAccount[];
  lastMidnightSave: MidnightAutoSaveInfo | null;
  onSaveAccounts: (nextAccounts: UserAccount[]) => void;
  onBackupRestored: () => void;
  onLogout: (reason?: LogoutReason, midnightInfo?: MidnightAutoSaveInfo) => void;
  onPreviewQrPage: (record: RomaneioRecord) => void;
}

type ActiveSection = ActiveSectionId | 'sem-acesso';

type RecebimentoSubId =
  | 'pesagem-romaneio'
  | 'pesagem-manual'
  | 'relatorios-romaneios'
  | 'tara'
  | 'ajuda';

type CadastroSubId = 'cadastro-produtor' | 'cadastro-variedade';

interface ModuleOption<T extends string> {
  id: T;
  title: string;
  description: string;
  icon: typeof Scale;
  accentClass: string;
}

const RECEBIMENTO_OPTIONS: ModuleOption<RecebimentoSubId>[] = [
  {
    id: 'pesagem-romaneio',
    title: 'Pesagem de romaneio',
    description:
      'Registro de pesagem vinculada ao romaneio de entrada da fruta.',
    icon: Scale,
    accentClass: 'text-[#005221] bg-[#005221]/8',
  },
  {
    id: 'pesagem-manual',
    title: 'Pesagem manual de romaneio',
    description:
      'Lançamento manual dos pesos e informações do romaneio quando necessário.',
    icon: ClipboardEdit,
    accentClass: 'text-[#F47900] bg-[#F47900]/10',
  },
  {
    id: 'relatorios-romaneios',
    title: 'Relatórios de romaneios',
    description:
      'Consulta e emissão de relatórios dos romaneios registrados no recebimento.',
    icon: FileBarChart2,
    accentClass: 'text-[#0090DA] bg-[#0090DA]/10',
  },
  {
    id: 'tara',
    title: 'Tara',
    description:
      'Cadastro de taras por palete ou por quantidade de caixas para desconto na pesagem.',
    icon: Layers,
    accentClass: 'text-[#005221] bg-[#005221]/8',
  },
  {
    id: 'ajuda',
    title: 'Ajuda',
    description:
      'Orientações operacionais e suporte para uso do módulo de recebimento.',
    icon: HelpCircle,
    accentClass: 'text-[#00421C] bg-[#8FC7A8]/25',
  },
];

const CADASTRO_OPTIONS: ModuleOption<CadastroSubId>[] = [
  {
    id: 'cadastro-produtor',
    title: 'Cadastro de produtor',
    description:
      'Registro e manutenção dos produtores vinculados aos romaneios de recebimento.',
    icon: Users,
    accentClass: 'text-[#005221] bg-[#005221]/8',
  },
  {
    id: 'cadastro-variedade',
    title: 'Cadastro de variedade',
    description:
      'Registro das variedades de fruta utilizadas no lançamento de paletes.',
    icon: Sprout,
    accentClass: 'text-[#F47900] bg-[#F47900]/10',
  },
];

const TARAS_STORAGE_KEY = 'safco_weighing_taras';
const PRODUCERS_STORAGE_KEY = 'safco_weighing_producers';
const VARIETIES_STORAGE_KEY = 'safco_weighing_varieties';
const SAVED_ROMANEIOS_KEY = 'safco_weighing_saved_romaneios';
const DISCARD_CONTROLS_STORAGE_KEY = 'safco_weighing_discard_controls';

function loadSavedTares(): TareItem[] {
  try {
    const raw = window.localStorage.getItem(TARAS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TareItem[];
    return parsed.map((item) => ({
      ...item,
      active: item.active !== false,
    }));
  } catch {
    return [];
  }
}

function loadSavedProducers(): ProducerItem[] {
  try {
    const raw = window.localStorage.getItem(PRODUCERS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ProducerItem[]) : [];
  } catch {
    return [];
  }
}

function loadSavedVarieties(): VarietyItem[] {
  try {
    const raw = window.localStorage.getItem(VARIETIES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as VarietyItem[]) : [];
  } catch {
    return [];
  }
}

function loadSavedRomaneios(): RomaneioRecord[] {
  try {
    const raw = window.localStorage.getItem(SAVED_ROMANEIOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<RomaneioRecord>[];
    return parsed.map((rec) => {
      const pallets = Array.isArray(rec.pallets) ? rec.pallets : [];
      const fallbackGross =
        Math.round(pallets.reduce((s, p) => s + (p.weightKg || 0), 0) * 100) /
        100;
      const grossWeightKg =
        typeof rec.grossWeightKg === 'number'
          ? rec.grossWeightKg
          : fallbackGross;
      const totalTareKg =
        typeof rec.totalTareKg === 'number' ? rec.totalTareKg : 0;
      const totalWeightKg =
        typeof rec.totalWeightKg === 'number'
          ? rec.totalWeightKg
          : Math.round((grossWeightKg - totalTareKg) * 100) / 100;

      return {
        id: rec.id || `${Date.now()}`,
        number: rec.number || 'ROM-0001',
        producerId: rec.producerId || '',
        producerName: rec.producerName || 'Produtor não informado',
        varietyId: rec.varietyId || '',
        varietyName: rec.varietyName || 'Variedade não informada',
        harvestDate: rec.harvestDate || '',
        notes: rec.notes || '',
        operator: rec.operator || '',
        createdAt: rec.createdAt || '',
        pallets,
        totalBoxes: typeof rec.totalBoxes === 'number' ? rec.totalBoxes : 0,
        grossWeightKg,
        palletTareKg:
          typeof rec.palletTareKg === 'number' ? rec.palletTareKg : 0,
        boxTareKg: typeof rec.boxTareKg === 'number' ? rec.boxTareKg : 0,
        totalTareKg,
        tareBreakdown: Array.isArray(rec.tareBreakdown)
          ? rec.tareBreakdown
          : [],
        totalWeightKg,
        isManual: Boolean(rec.isManual),
        palletCount:
          typeof rec.palletCount === 'number'
            ? rec.palletCount
            : pallets.length,
      };
    });
  } catch {
    return [];
  }
}

function loadSavedDiscardControls(): Record<string, DiscardControlRecord> {
  try {
    const raw = window.localStorage.getItem(DISCARD_CONTROLS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<
      string,
      Partial<DiscardControlRecord>
    >;
    if (!parsed || typeof parsed !== 'object') return {};

    const normalized: Record<string, DiscardControlRecord> = {};
    for (const [key, rec] of Object.entries(parsed)) {
      if (!rec || typeof rec !== 'object') continue;
      const entries = Array.isArray(rec.entries)
        ? rec.entries.map((entry, idx) => normalizeDiscardEntry(entry, idx + 1))
        : [];
      normalized[key] = {
        romaneioId: rec.romaneioId || key,
        romaneioNumber: rec.romaneioNumber || '',
        producerName: rec.producerName || '',
        varietyName: rec.varietyName || '',
        harvestDate: rec.harvestDate || '',
        netWeightKg: typeof rec.netWeightKg === 'number' ? rec.netWeightKg : 0,
        entries,
        updatedAt: rec.updatedAt || '',
      };
    }
    return normalized;
  } catch {
    return {};
  }
}

const BRAND_PALETTE = [
  { name: 'Verde SAFCO', hex: '#005221', bgClass: 'bg-[#005221]' },
  { name: 'Azul Oceano', hex: '#0090DA', bgClass: 'bg-[#0090DA]' },
  { name: 'Laranja Papaya', hex: '#F47900', bgClass: 'bg-[#F47900]' },
  { name: 'Vermelho Papaya', hex: '#E61910', bgClass: 'bg-[#E61910]' },
];

export function HomeScreen({
  session,
  accounts,
  lastMidnightSave,
  onSaveAccounts,
  onBackupRestored,
  onLogout,
  onPreviewQrPage,
}: HomeScreenProps) {
  const currentAccount = useMemo(
    () => accounts.find((acc) => acc.id === session.accountId) ?? null,
    [accounts, session.accountId],
  );

  const effectivePermissions = useMemo(
    () =>
      normalizePermissions(
        currentAccount ? currentAccount.permissions : session.permissions,
      ),
    [currentAccount, session.permissions],
  );

  const visibleRecebimentoOptions = useMemo(
    () =>
      RECEBIMENTO_OPTIONS.filter((opt) =>
        effectivePermissions.includes(opt.id),
      ),
    [effectivePermissions],
  );

  const visibleCadastroOptions = useMemo(
    () =>
      CADASTRO_OPTIONS.filter((opt) => effectivePermissions.includes(opt.id)),
    [effectivePermissions],
  );

  const pendingAccountsCount = useMemo(
    () => accounts.filter((acc) => acc.status === 'pending').length,
    [accounts],
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<ActiveSection>(() => {
    try {
      const savedSection = window.localStorage.getItem(
        ACTIVE_SECTION_STORAGE_KEY,
      ) as ActiveSectionId | null;
      if (
        savedSection &&
        canAccessSection(session.permissions, savedSection)
      ) {
        return savedSection;
      }
    } catch {
      // Ignore read errors
    }
    return getFirstPermittedSection(session.permissions) ?? 'sem-acesso';
  });
  const [recebimentoExpanded, setRecebimentoExpanded] = useState(false);
  const [cadastroExpanded, setCadastroExpanded] = useState(false);
  const [tares, setTares] = useState<TareItem[]>(() => loadSavedTares());
  const [producers, setProducers] = useState<ProducerItem[]>(() =>
    loadSavedProducers(),
  );
  const [varieties, setVarieties] = useState<VarietyItem[]>(() =>
    loadSavedVarieties(),
  );
  const [savedRomaneios, setSavedRomaneios] = useState<RomaneioRecord[]>(() =>
    loadSavedRomaneios(),
  );
  const [discardControls, setDiscardControls] = useState<
    Record<string, DiscardControlRecord>
  >(() => loadSavedDiscardControls());
  const [now, setNow] = useState(() => new Date());
  const [idleNotice, setIdleNotice] = useState<string | null>(null);
  const lastActivityAtRef = useRef<number>((() => {
    try {
      const saved = window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
    } catch {
      // Ignore read errors
    }
    return Date.now();
  })());

  // Encerra sessão se a conta for bloqueada/removida em tempo real
  useEffect(() => {
    if (accounts.length > 0 && (!currentAccount || currentAccount.status !== 'authorized')) {
      onLogout('revoked');
    }
  }, [accounts.length, currentAccount, onLogout]);

  // Garante que a aba ativa sempre pertença às permissões do usuário
  useEffect(() => {
    if (activeSection === 'sem-acesso') {
      const first = getFirstPermittedSection(effectivePermissions);
      if (first) setActiveSection(first);
      return;
    }
    if (!canAccessSection(effectivePermissions, activeSection)) {
      const fallback = getFirstPermittedSection(effectivePermissions);
      setActiveSection(fallback ?? 'sem-acesso');
    }
  }, [activeSection, effectivePermissions]);

  useEffect(() => {
    if (activeSection !== 'sem-acesso') {
      saveStorageAndMirror(ACTIVE_SECTION_STORAGE_KEY, activeSection);
    }
  }, [activeSection]);

  const handleSaveTares = (nextTares: TareItem[]) => {
    setTares(nextTares);
    saveStorageAndMirror(TARAS_STORAGE_KEY, JSON.stringify(nextTares));
  };

  const handleSaveProducers = (nextProducers: ProducerItem[]) => {
    setProducers(nextProducers);
    saveStorageAndMirror(
      PRODUCERS_STORAGE_KEY,
      JSON.stringify(nextProducers),
    );
  };

  const handleSaveVarieties = (nextVarieties: VarietyItem[]) => {
    setVarieties(nextVarieties);
    saveStorageAndMirror(
      VARIETIES_STORAGE_KEY,
      JSON.stringify(nextVarieties),
    );
  };

  const persistRomaneios = (nextRomaneios: RomaneioRecord[]) => {
    setSavedRomaneios(nextRomaneios);
    saveStorageAndMirror(SAVED_ROMANEIOS_KEY, JSON.stringify(nextRomaneios));
  };

  const handleAddRomaneio = (newRecord: RomaneioRecord) => {
    persistRomaneios([newRecord, ...savedRomaneios]);
  };

  const handleUpdateRomaneio = (updatedRecord: RomaneioRecord) => {
    persistRomaneios(
      savedRomaneios.map((r) => (r.id === updatedRecord.id ? updatedRecord : r)),
    );
  };

  const handleDeleteRomaneio = (id: string) => {
    persistRomaneios(savedRomaneios.filter((r) => r.id !== id));
  };

  const persistDiscardControls = (
    nextControls: Record<string, DiscardControlRecord>,
  ) => {
    setDiscardControls(nextControls);
    saveStorageAndMirror(
      DISCARD_CONTROLS_STORAGE_KEY,
      JSON.stringify(nextControls),
    );
  };

  const handleSaveDiscardRecord = (record: DiscardControlRecord) => {
    persistDiscardControls({
      ...discardControls,
      [record.romaneioId]: record,
    });
  };

  const handleClearDiscardRecord = (romaneioId: string) => {
    if (!(romaneioId in discardControls)) return;
    const next = { ...discardControls };
    delete next[romaneioId];
    persistDiscardControls(next);
  };

  const midnightSnapshotRef = useRef({
    tares,
    producers,
    varieties,
    savedRomaneios,
    discardControls,
    accounts,
    session,
    onLogout,
  });
  midnightSnapshotRef.current = {
    tares,
    producers,
    varieties,
    savedRomaneios,
    discardControls,
    accounts,
    session,
    onLogout,
  };
  const midnightTriggeredRef = useRef(false);

  useEffect(() => {
    const triggerMidnightSaveAndLogout = (currentNow: Date) => {
      if (midnightTriggeredRef.current) return;
      midnightTriggeredRef.current = true;
      const snap = midnightSnapshotRef.current;

      try {
        saveStorageAndMirror(TARAS_STORAGE_KEY, JSON.stringify(snap.tares));
        saveStorageAndMirror(
          PRODUCERS_STORAGE_KEY,
          JSON.stringify(snap.producers),
        );
        saveStorageAndMirror(
          VARIETIES_STORAGE_KEY,
          JSON.stringify(snap.varieties),
        );
        saveStorageAndMirror(
          SAVED_ROMANEIOS_KEY,
          JSON.stringify(snap.savedRomaneios),
        );
        saveStorageAndMirror(
          DISCARD_CONTROLS_STORAGE_KEY,
          JSON.stringify(snap.discardControls),
        );
        saveStorageAndMirror(
          ACCOUNTS_STORAGE_KEY,
          JSON.stringify(snap.accounts),
        );
        syncAllStorageKeysToMirror();
        window.dispatchEvent(new CustomEvent('safco:midnight-autosave'));
      } catch {
        // Ignore storage errors
      }

      const info: MidnightAutoSaveInfo = {
        savedAt: currentNow.toISOString(),
        previousDate: snap.session.sessionDate,
        username: snap.session.username,
        counts: {
          romaneios: snap.savedRomaneios.length,
          tares: snap.tares.length,
          producers: snap.producers.length,
          varieties: snap.varieties.length,
          discardControls: Object.keys(snap.discardControls).length,
          accounts: snap.accounts.length,
        },
      };

      snap.onLogout('midnight', info);
    };

    const checkNow = () => {
      const currentNow = new Date();
      setNow(currentNow);
      if (
        hasCrossedMidnight(
          midnightSnapshotRef.current.session.sessionDate,
          currentNow,
        )
      ) {
        triggerMidnightSaveAndLogout(currentNow);
      }
    };

    checkNow();
    const interval = window.setInterval(checkNow, 1000);
    const midnightTimeout = window.setTimeout(
      checkNow,
      getMsUntilNextMidnight(new Date()),
    );

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(midnightTimeout);
    };
  }, [session.sessionDate]);

  const idleContextRef = useRef({
    activeSection,
    effectivePermissions,
    recebimentoExpanded,
    cadastroExpanded,
    mobileMenuOpen,
  });
  idleContextRef.current = {
    activeSection,
    effectivePermissions,
    recebimentoExpanded,
    cadastroExpanded,
    mobileMenuOpen,
  };

  useEffect(() => {
    let idleTimeoutId: number | undefined;
    let lastMouseMark = 0;

    const readEffectiveLastActivity = () => {
      try {
        const raw = window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
        if (raw) {
          const parsed = Number(raw);
          if (Number.isFinite(parsed) && parsed > 0) {
            lastActivityAtRef.current = parsed;
            return parsed;
          }
        }
      } catch {
        // Ignore read error
      }
      return lastActivityAtRef.current;
    };

    const writeLastActivity = (ts: number) => {
      lastActivityAtRef.current = ts;
      try {
        window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(ts));
      } catch {
        // Ignore write error
      }
    };

    const handleIdleReturn = (nowMs: number) => {
      const ctx = idleContextRef.current;
      const homeTarget =
        getFirstPermittedSection(ctx.effectivePermissions) ?? 'sem-acesso';

      syncAllStorageKeysToMirror();
      writeLastActivity(nowMs);

      if (
        ctx.activeSection !== homeTarget ||
        ctx.recebimentoExpanded ||
        ctx.cadastroExpanded ||
        ctx.mobileMenuOpen
      ) {
        setRecebimentoExpanded(false);
        setCadastroExpanded(false);
        setMobileMenuOpen(false);
        setActiveSection(homeTarget);
        const timeText = new Date(nowMs).toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setIdleNotice(
          `Retorno automático à Tela Inicial às ${timeText} após 30 minutos de inatividade. Todos os dados e rascunhos foram salvos.`,
        );
      }
    };

    const scheduleIdleTimer = () => {
      if (idleTimeoutId !== undefined) {
        window.clearTimeout(idleTimeoutId);
      }
      const last = readEffectiveLastActivity();
      const remaining = Math.max(100, IDLE_HOME_TIMEOUT_MS - (Date.now() - last));
      idleTimeoutId = window.setTimeout(() => {
        checkIdleTimeout();
      }, remaining + 50);
    };

    const checkIdleTimeout = () => {
      const nowMs = Date.now();
      const last = readEffectiveLastActivity();
      if (hasIdleTimeoutElapsed(last, nowMs, IDLE_HOME_TIMEOUT_MS)) {
        handleIdleReturn(nowMs);
        scheduleIdleTimer();
      }
    };

    const markUserActivity = () => {
      const nowMs = Date.now();
      writeLastActivity(nowMs);
      scheduleIdleTimer();
    };

    const handleMouseMove = () => {
      const nowMs = Date.now();
      if (nowMs - lastMouseMark >= 2000) {
        lastMouseMark = nowMs;
        markUserActivity();
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkIdleTimeout();
      }
    };

    checkIdleTimeout();
    scheduleIdleTimer();

    const intervalId = window.setInterval(checkIdleTimeout, 10_000);
    const activeEvents: (keyof WindowEventMap)[] = [
      'pointerdown',
      'mousedown',
      'keydown',
      'touchstart',
      'wheel',
      'click',
      'input',
    ];
    activeEvents.forEach((evt) =>
      window.addEventListener(evt, markUserActivity, { passive: true }),
    );
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (idleTimeoutId !== undefined) {
        window.clearTimeout(idleTimeoutId);
      }
      window.clearInterval(intervalId);
      activeEvents.forEach((evt) =>
        window.removeEventListener(evt, markUserActivity),
      );
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  const navigateIfPermitted = (target: ActiveSectionId) => {
    setIdleNotice(null);
    if (!canAccessSection(effectivePermissions, target)) {
      const fallback = getFirstPermittedSection(effectivePermissions);
      setActiveSection(fallback ?? 'sem-acesso');
      setMobileMenuOpen(false);
      return;
    }
    setActiveSection(target);
    setMobileMenuOpen(false);
  };

  const handleSelectHome = () => {
    navigateIfPermitted('home');
  };

  const handleToggleRecebimento = () => {
    if (!canAccessSection(effectivePermissions, 'recebimento')) return;
    setRecebimentoExpanded((prev) => !prev);
    setActiveSection('recebimento');
  };

  const handleOpenRecebimentoFromCard = () => {
    if (!canAccessSection(effectivePermissions, 'recebimento')) {
      handleSelectHome();
      return;
    }
    setRecebimentoExpanded(true);
    setActiveSection('recebimento');
    setMobileMenuOpen(false);
  };

  const handleSelectRecebimentoSub = (optionId: RecebimentoSubId) => {
    if (!canAccessSection(effectivePermissions, optionId)) return;
    setRecebimentoExpanded(true);
    setActiveSection(optionId);
    setMobileMenuOpen(false);
  };

  const handleToggleCadastro = () => {
    if (!canAccessSection(effectivePermissions, 'cadastro')) return;
    setCadastroExpanded((prev) => !prev);
    setActiveSection('cadastro');
  };

  const handleOpenCadastroFromCard = () => {
    if (!canAccessSection(effectivePermissions, 'cadastro')) {
      handleSelectHome();
      return;
    }
    setCadastroExpanded(true);
    setActiveSection('cadastro');
    setMobileMenuOpen(false);
  };

  const handleSelectCadastroSub = (optionId: CadastroSubId) => {
    if (!canAccessSection(effectivePermissions, optionId)) return;
    setCadastroExpanded(true);
    setActiveSection(optionId);
    setMobileMenuOpen(false);
  };

  const handleSelectGerenciarAcesso = () => {
    navigateIfPermitted('gerenciar-acesso');
  };

  const handleSelectConfiguracoes = () => {
    navigateIfPermitted('configuracoes');
  };

  const handleSelectSobre = () => {
    navigateIfPermitted('sobre');
  };

  const handleSelectControleDescarte = () => {
    navigateIfPermitted('controle-descarte');
  };

  const formattedDate = now.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const formattedTime = now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const selectedRecebimentoOption = visibleRecebimentoOptions.find(
    (item) => item.id === activeSection,
  );
  const selectedCadastroOption = visibleCadastroOptions.find(
    (item) => item.id === activeSection,
  );

  const isRecebimentoGroupActive =
    activeSection === 'recebimento' || Boolean(selectedRecebimentoOption);
  const isCadastroGroupActive =
    activeSection === 'cadastro' || Boolean(selectedCadastroOption);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5 overflow-y-auto">
      <div className="space-y-7">
        {/* Bloco da Marca SAFCO */}
        <div className="space-y-3">
          <div className="bg-white rounded-xl p-3.5 flex items-center justify-center">
            <BrandLogo variant="safco" className="h-14 w-auto max-w-full" />
          </div>
          <div className="px-1">
            <p className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              SAFCO WEIGHING
            </p>
            <p className="text-xs text-[#B7DAC6]">
              South American Fruit Company
            </p>
          </div>
        </div>

        {/* Navegação Principal (filtrada por usuário) */}
        <nav aria-label="Navegação principal" className="space-y-1.5">
          {effectivePermissions.includes('home') && (
            <button
              type="button"
              onClick={handleSelectHome}
              className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] ${
                activeSection === 'home'
                  ? 'bg-white/14 text-white'
                  : 'text-[#D6E8DD] hover:bg-white/8 hover:text-white'
              }`}
            >
              <Home
                className={`h-4 w-4 shrink-0 ${
                  activeSection === 'home' ? 'text-[#F47900]' : 'text-[#8FC7A8]'
                }`}
              />
              <span>Tela Inicial</span>
            </button>
          )}

          {/* Módulo 1: Recebimento da fruta */}
          {visibleRecebimentoOptions.length > 0 && (
            <div className="pt-1 space-y-1">
              <button
                type="button"
                onClick={handleToggleRecebimento}
                aria-expanded={recebimentoExpanded}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] ${
                  isRecebimentoGroupActive
                    ? 'bg-white/14 text-white'
                    : 'text-[#D6E8DD] hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <PackageCheck
                    className={`h-4 w-4 shrink-0 ${
                      isRecebimentoGroupActive
                        ? 'text-[#F47900]'
                        : 'text-[#8FC7A8]'
                    }`}
                  />
                  <span className="truncate">Recebimento da fruta</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#B7DAC6] transition-transform duration-200 ${
                    recebimentoExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {recebimentoExpanded && (
                <div className="pl-4 space-y-1 pt-1">
                  {visibleRecebimentoOptions.map((option) => {
                    const Icon = option.icon;
                    const isActive = activeSection === option.id;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => handleSelectRecebimentoSub(option.id)}
                        className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0090DA] ${
                          isActive
                            ? 'bg-[#005221] text-white ring-1 ring-white/25'
                            : 'text-[#CFE3D7] hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isActive ? 'text-[#F47900]' : 'text-[#8FC7A8]'
                          }`}
                        />
                        <span className="truncate">{option.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Controle de descarte (abaixo de Recebimento da fruta) */}
          {effectivePermissions.includes('controle-descarte') && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleSelectControleDescarte}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] ${
                  activeSection === 'controle-descarte'
                    ? 'bg-white/14 text-white'
                    : 'text-[#D6E8DD] hover:bg-white/8 hover:text-white'
                }`}
              >
                <PackageMinus
                  className={`h-4 w-4 shrink-0 ${
                    activeSection === 'controle-descarte'
                      ? 'text-[#F47900]'
                      : 'text-[#8FC7A8]'
                  }`}
                />
                <span>Controle de descarte</span>
              </button>
            </div>
          )}

          {/* Módulo 2: Cadastro (abaixo de Controle de descarte) */}
          {visibleCadastroOptions.length > 0 && (
            <div className="pt-1 space-y-1">
              <button
                type="button"
                onClick={handleToggleCadastro}
                aria-expanded={cadastroExpanded}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] ${
                  isCadastroGroupActive
                    ? 'bg-white/14 text-white'
                    : 'text-[#D6E8DD] hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <FolderPlus
                    className={`h-4 w-4 shrink-0 ${
                      isCadastroGroupActive
                        ? 'text-[#F47900]'
                        : 'text-[#8FC7A8]'
                    }`}
                  />
                  <span className="truncate">Cadastro</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#B7DAC6] transition-transform duration-200 ${
                    cadastroExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {cadastroExpanded && (
                <div className="pl-4 space-y-1 pt-1">
                  {visibleCadastroOptions.map((option) => {
                    const Icon = option.icon;
                    const isActive = activeSection === option.id;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => handleSelectCadastroSub(option.id)}
                        className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0090DA] ${
                          isActive
                            ? 'bg-[#005221] text-white ring-1 ring-white/25'
                            : 'text-[#CFE3D7] hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isActive ? 'text-[#F47900]' : 'text-[#8FC7A8]'
                          }`}
                        />
                        <span className="truncate">{option.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Gerenciar Acesso */}
          {effectivePermissions.includes('gerenciar-acesso') && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleSelectGerenciarAcesso}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] ${
                  activeSection === 'gerenciar-acesso'
                    ? 'bg-white/14 text-white'
                    : 'text-[#D6E8DD] hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <ShieldCheck
                    className={`h-4 w-4 shrink-0 ${
                      activeSection === 'gerenciar-acesso'
                        ? 'text-[#F47900]'
                        : 'text-[#8FC7A8]'
                    }`}
                  />
                  <span className="truncate">Gerenciar Acesso</span>
                </span>
                {pendingAccountsCount > 0 && (
                  <span className="font-mono tabular-nums text-xs font-bold text-[#F47900] shrink-0">
                    {pendingAccountsCount}
                  </span>
                )}
              </button>
            </div>
          )}

          {/* Configurações */}
          {effectivePermissions.includes('configuracoes') && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleSelectConfiguracoes}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] ${
                  activeSection === 'configuracoes'
                    ? 'bg-white/14 text-white'
                    : 'text-[#D6E8DD] hover:bg-white/8 hover:text-white'
                }`}
              >
                <Settings
                  className={`h-4 w-4 shrink-0 ${
                    activeSection === 'configuracoes'
                      ? 'text-[#F47900]'
                      : 'text-[#8FC7A8]'
                  }`}
                />
                <span>Configurações</span>
              </button>
            </div>
          )}

          {/* Sobre o Sistema */}
          {effectivePermissions.includes('sobre') && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleSelectSobre}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] ${
                  activeSection === 'sobre'
                    ? 'bg-white/14 text-white'
                    : 'text-[#D6E8DD] hover:bg-white/8 hover:text-white'
                }`}
              >
                <Info
                  className={`h-4 w-4 shrink-0 ${
                    activeSection === 'sobre'
                      ? 'text-[#F47900]'
                      : 'text-[#8FC7A8]'
                  }`}
                />
                <span>Sobre o Sistema</span>
              </button>
            </div>
          )}
        </nav>
      </div>

      {/* Co-branding Mais Papaya + Encerrar Sessão */}
      <div className="space-y-4 pt-6 border-t border-white/12 mt-6">
        <div className="bg-white rounded-xl p-3 flex items-center justify-center">
          <BrandLogo variant="papaya" className="h-12 w-auto max-w-full" />
        </div>

        <button
          type="button"
          onClick={() => onLogout('manual')}
          className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0090DA]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sair do sistema</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F8F7] text-[#112218]">
      {/* Sidebar Fixa Desktop */}
      <aside className="hidden lg:block w-[280px] shrink-0 bg-[#00421C] text-white">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/45"
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[280px] max-w-[85vw] bg-[#00421C] text-white h-full shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Fechar menu"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#DCE5DF] px-4 sm:px-8 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu lateral"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE5DF] text-[#112218] hover:bg-[#F6F8F7]"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <button
                type="button"
                onClick={handleSelectHome}
                className="font-display font-bold text-[#00421C] hover:underline shrink-0 cursor-pointer"
              >
                SAFCO WEIGHING
              </button>
              <span aria-hidden="true" className="text-[#86998E] shrink-0">
                /
              </span>
              {activeSection === 'home' && (
                <span className="text-[#4A6154] font-medium truncate">
                  Tela Inicial
                </span>
              )}

              {isRecebimentoGroupActive && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenRecebimentoFromCard}
                    className={`font-medium shrink-0 cursor-pointer ${
                      activeSection === 'recebimento'
                        ? 'text-[#00421C]'
                        : 'text-[#4A6154] hover:text-[#00421C] hover:underline'
                    }`}
                  >
                    Recebimento da fruta
                  </button>
                  {selectedRecebimentoOption && (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-[#86998E] shrink-0"
                      >
                        /
                      </span>
                      <span className="text-[#00421C] font-medium truncate">
                        {selectedRecebimentoOption.title}
                      </span>
                    </>
                  )}
                </>
              )}

              {isCadastroGroupActive && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenCadastroFromCard}
                    className={`font-medium shrink-0 cursor-pointer ${
                      activeSection === 'cadastro'
                        ? 'text-[#00421C]'
                        : 'text-[#4A6154] hover:text-[#00421C] hover:underline'
                    }`}
                  >
                    Cadastro
                  </button>
                  {selectedCadastroOption && (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-[#86998E] shrink-0"
                      >
                        /
                      </span>
                      <span className="text-[#00421C] font-medium truncate">
                        {selectedCadastroOption.title}
                      </span>
                    </>
                  )}
                </>
              )}

              {activeSection === 'controle-descarte' && (
                <span className="text-[#00421C] font-medium truncate">
                  Controle de descarte
                </span>
              )}

              {activeSection === 'gerenciar-acesso' && (
                <span className="text-[#00421C] font-medium truncate">
                  Gerenciar Acesso
                </span>
              )}

              {activeSection === 'configuracoes' && (
                <span className="text-[#00421C] font-medium truncate">
                  Configurações
                </span>
              )}

              {activeSection === 'sobre' && (
                <span className="text-[#00421C] font-medium truncate">
                  Sobre o Sistema
                </span>
              )}
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-[#4A6154] font-mono tabular-nums whitespace-nowrap shrink-0">
            <span>{session.username}</span>
            <span aria-hidden="true">·</span>
            <span>{formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span>{formattedTime}</span>
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onLogout('manual')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] transition-colors hover:bg-[#F6F8F7] hover:border-[#B9C9BF] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005221]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#5C7366]" />
              <span>Sair</span>
            </button>
          </div>
        </header>

        {/* Conteúdo Dinâmico */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-8 space-y-8">
          {idleNotice && activeSection === 'home' && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-[#005221]/25 bg-[#005221]/6 px-4 py-3 text-xs text-[#00421C]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="h-4 w-4 text-[#005221] shrink-0" />
                <span>{idleNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setIdleNotice(null)}
                aria-label="Fechar aviso de inatividade"
                className="text-[#4A6154] hover:text-[#112218] p-1 rounded-md cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {activeSection === 'home' && (
            <>
              {/* Card Hero de Boas-vindas com as duas logos reais */}
              <section className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden">
                <div className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#00421C] text-balance">
                      Bem-vindo ao SAFCO WEIGHING, {session.username}
                    </h1>

                    <p className="text-sm sm:text-base text-[#4A6154] leading-relaxed max-w-2xl">
                      Esta é a tela inicial do sistema, estruturada com a identidade
                      visual oficial das marcas SAFCO e Mais Papaya. Acesse os
                      módulos abaixo ou pelo menu lateral.
                    </p>

                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      {visibleRecebimentoOptions.length > 0 && (
                        <button
                          type="button"
                          onClick={handleOpenRecebimentoFromCard}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#005221] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#00421C] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900]"
                        >
                          <PackageCheck className="h-4 w-4 text-[#F47900]" />
                          <span>Recebimento da fruta</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}

                      {effectivePermissions.includes('controle-descarte') && (
                        <button
                          type="button"
                          onClick={handleSelectControleDescarte}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2.5 text-sm font-semibold text-[#00421C] transition-colors hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005221]"
                        >
                          <PackageMinus className="h-4 w-4 text-[#E61910]" />
                          <span>Controle de descarte</span>
                        </button>
                      )}

                      {visibleCadastroOptions.length > 0 && (
                        <button
                          type="button"
                          onClick={handleOpenCadastroFromCard}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2.5 text-sm font-semibold text-[#00421C] transition-colors hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005221]"
                        >
                          <FolderPlus className="h-4 w-4 text-[#0090DA]" />
                          <span>Cadastro</span>
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C7366] font-mono tabular-nums pl-1">
                        <span>Entrada às {session.loginTime}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formattedDate}</span>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <div className="bg-[#F6F8F7] border border-[#DCE5DF] rounded-xl p-4 sm:p-5 grid grid-cols-2 gap-4 items-stretch">
                      <div className="bg-white border border-[#E6EDE8] rounded-lg p-4 flex flex-col items-center justify-center gap-2 min-h-[124px]">
                        <BrandLogo variant="safco" className="h-14 sm:h-16 w-auto max-w-full" />
                        <span className="text-[11px] font-medium text-[#5C7366]">
                          SAFCO
                        </span>
                      </div>

                      <div className="bg-white border border-[#E6EDE8] rounded-lg p-4 flex flex-col items-center justify-center gap-2 min-h-[124px]">
                        <BrandLogo variant="papaya" className="h-14 sm:h-16 w-auto max-w-full" />
                        <span className="text-[11px] font-medium text-[#5C7366]">
                          Mais Papaya
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Filete institucional com as cores das duas marcas */}
                <div className="h-1.5 w-full flex">
                  <div className="w-2/5 bg-[#005221]" />
                  <div className="w-1/5 bg-[#0090DA]" />
                  <div className="w-1/5 bg-[#F47900]" />
                  <div className="w-1/5 bg-[#E61910]" />
                </div>
              </section>

              {/* Grid Estrutural da Tela Inicial */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 01. Módulo 1 — Recebimento da fruta */}
                {visibleRecebimentoOptions.length > 0 && (
                  <div className="bg-white border border-[#DCE5DF] rounded-xl p-6 flex flex-col justify-between space-y-5">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-[#0090DA]">
                            Módulo 1
                          </p>
                          <h2 className="text-base font-semibold text-[#00421C]">
                            Recebimento da fruta
                          </h2>
                        </div>
                        <PackageCheck className="h-4 w-4 text-[#005221] shrink-0 mt-0.5" />
                      </div>

                      <ul className="divide-y divide-[#EEF2EF] text-xs text-[#4A6154]">
                        {visibleRecebimentoOptions.map((option) => (
                          <li key={option.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectRecebimentoSub(option.id)}
                              className="w-full py-2 flex items-center justify-between gap-2 text-left hover:text-[#005221] transition-colors cursor-pointer"
                            >
                              <span>{option.title}</span>
                              <span className="inline-flex items-center gap-2 font-mono tabular-nums text-[#5C7366]">
                                {option.id === 'relatorios-romaneios' &&
                                  savedRomaneios.length > 0 && (
                                    <span>{savedRomaneios.length}</span>
                                  )}
                                <ArrowRight className="h-3.5 w-3.5 text-[#86998E] shrink-0" />
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenRecebimentoFromCard}
                      className="w-full min-h-[40px] rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-4 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#EBF2EE] transition-colors cursor-pointer"
                    >
                      Ver opções do módulo
                    </button>
                  </div>
                )}

                {/* 02. Módulo 2 — Cadastro */}
                {visibleCadastroOptions.length > 0 && (
                  <div className="bg-white border border-[#DCE5DF] rounded-xl p-6 flex flex-col justify-between space-y-5">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-[#0090DA]">
                            Módulo 2
                          </p>
                          <h2 className="text-base font-semibold text-[#00421C]">
                            Cadastro
                          </h2>
                        </div>
                        <FolderPlus className="h-4 w-4 text-[#F47900] shrink-0 mt-0.5" />
                      </div>

                      <ul className="divide-y divide-[#EEF2EF] text-xs text-[#4A6154]">
                        {visibleCadastroOptions.map((option) => (
                          <li key={option.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectCadastroSub(option.id)}
                              className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:text-[#005221] transition-colors cursor-pointer"
                            >
                              <span>{option.title}</span>
                              <span className="inline-flex items-center gap-2 font-mono tabular-nums text-[#5C7366]">
                                <span>
                                  {option.id === 'cadastro-produtor'
                                    ? producers.length
                                    : varieties.length}
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 text-[#86998E] shrink-0" />
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenCadastroFromCard}
                      className="w-full min-h-[40px] rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-4 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#EBF2EE] transition-colors cursor-pointer"
                    >
                      Abrir cadastros
                    </button>
                  </div>
                )}

                {/* 03. Sessão Ativa */}
                <div className="bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-[#00421C]">
                        Sessão do Operador
                      </h2>
                      <p className="text-xs text-[#5C7366]">
                        Dados da autenticação atual no sistema.
                      </p>
                    </div>
                    <UserCheck className="h-4 w-4 text-[#005221] shrink-0 mt-0.5" />
                  </div>

                  <dl className="divide-y divide-[#EEF2EF] text-xs">
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5C7366]">Operador</dt>
                      <dd className="font-medium text-[#112218] truncate">
                        {session.fullName || session.username} ({session.username})
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5C7366]">Início da sessão</dt>
                      <dd className="font-mono tabular-nums text-[#112218]">
                        {session.loginTime}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5C7366]">Fechamento à meia-noite</dt>
                      <dd className="font-medium text-[#112218]">
                        Salva tudo às 00:00 e volta ao login
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5C7366]">Situação</dt>
                      <dd className="inline-flex items-center gap-1.5 font-medium text-[#005221]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Conectado</span>
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* 04. Identidade de Cores */}
                <div className="bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-[#00421C]">
                      Identidade do Sistema
                    </h2>
                    <p className="text-xs text-[#5C7366]">
                      Paleta extraída diretamente das logos SAFCO e Mais Papaya.
                    </p>
                  </div>

                  <div className="divide-y divide-[#EEF2EF]">
                    {BRAND_PALETTE.map((color) => (
                      <div
                        key={color.hex}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`h-4 w-4 rounded border border-black/10 shrink-0 ${color.bgClass}`}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-[#112218] truncate">
                            {color.name}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-[#5C7366] shrink-0">
                          {color.hex}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}

          {activeSection === 'recebimento' && (
            <section className="space-y-6">
              <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#0090DA]">
                    Módulo 1
                  </p>
                  <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
                    Recebimento da fruta
                  </h1>
                  <p className="text-sm text-[#4A6154]">
                    Selecione uma das opções abaixo para acessar a rotina correspondente.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSelectHome}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Voltar à Tela Inicial</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {visibleRecebimentoOptions.map((option, index) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleSelectRecebimentoSub(option.id)}
                      className="group bg-white border border-[#DCE5DF] rounded-2xl p-6 text-left transition-colors hover:border-[#005221] flex flex-col justify-between gap-6 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005221]"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <span className="text-xs font-mono tabular-nums text-[#5C7366]">
                            0{index + 1}.
                          </span>
                          <h2 className="text-lg font-semibold text-[#00421C] group-hover:text-[#005221]">
                            {option.title}
                          </h2>
                          <p className="text-sm text-[#4A6154] leading-relaxed">
                            {option.description}
                          </p>
                        </div>

                        <div
                          className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${option.accentClass}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                      </div>

                      <div className="pt-4 border-t border-[#EEF2EF] flex items-center justify-between text-xs font-semibold text-[#005221]">
                        <span>Acessar opção</span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {activeSection === 'cadastro' && (
            <section className="space-y-6">
              <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#0090DA]">
                    Módulo 2
                  </p>
                  <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
                    Cadastro
                  </h1>
                  <p className="text-sm text-[#4A6154]">
                    Gerencie os registros base utilizados na pesagem de romaneio.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSelectHome}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Voltar à Tela Inicial</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {visibleCadastroOptions.map((option, index) => {
                  const Icon = option.icon;
                  const count =
                    option.id === 'cadastro-produtor'
                      ? producers.length
                      : varieties.length;

                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleSelectCadastroSub(option.id)}
                      className="group bg-white border border-[#DCE5DF] rounded-2xl p-6 text-left transition-colors hover:border-[#005221] flex flex-col justify-between gap-6 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005221]"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <span className="text-xs font-mono tabular-nums text-[#5C7366]">
                            0{index + 1}.
                          </span>
                          <h2 className="text-lg font-semibold text-[#00421C] group-hover:text-[#005221]">
                            {option.title}
                          </h2>
                          <p className="text-sm text-[#4A6154] leading-relaxed">
                            {option.description}
                          </p>
                        </div>

                        <div
                          className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${option.accentClass}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                      </div>

                      <div className="pt-4 border-t border-[#EEF2EF] flex items-center justify-between text-xs font-semibold text-[#005221]">
                        <span className="font-mono tabular-nums text-[#5C7366] font-normal">
                          {count} {count === 1 ? 'registro' : 'registros'}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span>Acessar cadastro</span>
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {activeSection === 'pesagem-romaneio' && (
            <PesagemRomaneioView
              operatorName={session.username}
              tares={tares}
              producers={producers}
              varieties={varieties}
              savedRomaneios={savedRomaneios}
              onSaveRomaneio={handleAddRomaneio}
              onPreviewQrPage={onPreviewQrPage}
              onOpenRelatorios={() =>
                handleSelectRecebimentoSub('relatorios-romaneios')
              }
              onOpenTara={() => handleSelectRecebimentoSub('tara')}
              onOpenCadastroProdutor={() =>
                handleSelectCadastroSub('cadastro-produtor')
              }
              onOpenCadastroVariedade={() =>
                handleSelectCadastroSub('cadastro-variedade')
              }
              onBack={handleOpenRecebimentoFromCard}
            />
          )}

          {activeSection === 'pesagem-manual' && (
            <PesagemManualView
              operatorName={session.username}
              producers={producers}
              varieties={varieties}
              savedRomaneios={savedRomaneios}
              onSaveRomaneio={handleAddRomaneio}
              onPreviewQrPage={onPreviewQrPage}
              onOpenRelatorios={() =>
                handleSelectRecebimentoSub('relatorios-romaneios')
              }
              onOpenCadastroProdutor={() =>
                handleSelectCadastroSub('cadastro-produtor')
              }
              onOpenCadastroVariedade={() =>
                handleSelectCadastroSub('cadastro-variedade')
              }
              onBack={handleOpenRecebimentoFromCard}
            />
          )}

          {activeSection === 'relatorios-romaneios' && (
            <RelatoriosRomaneiosView
              romaneios={savedRomaneios}
              producers={producers}
              varieties={varieties}
              tares={tares}
              onUpdateRomaneio={handleUpdateRomaneio}
              onDeleteRomaneio={handleDeleteRomaneio}
              onPreviewQrPage={onPreviewQrPage}
              onOpenPesagem={() =>
                handleSelectRecebimentoSub('pesagem-romaneio')
              }
              onBack={handleOpenRecebimentoFromCard}
            />
          )}

          {activeSection === 'tara' && (
            <TaraView
              tares={tares}
              onSaveTares={handleSaveTares}
              onBack={handleOpenRecebimentoFromCard}
            />
          )}

          {activeSection === 'cadastro-produtor' && (
            <CadastroProdutorView
              producers={producers}
              onSaveProducers={handleSaveProducers}
              onBack={handleOpenCadastroFromCard}
            />
          )}

          {activeSection === 'cadastro-variedade' && (
            <CadastroVariedadeView
              varieties={varieties}
              onSaveVarieties={handleSaveVarieties}
              onBack={handleOpenCadastroFromCard}
            />
          )}

          {activeSection === 'controle-descarte' &&
            effectivePermissions.includes('controle-descarte') && (
              <ControleDescarteView
                romaneios={savedRomaneios}
                tares={tares}
                discardRecords={discardControls}
                onSaveDiscardRecord={handleSaveDiscardRecord}
                onClearDiscardRecord={handleClearDiscardRecord}
                onOpenPesagem={() =>
                  handleSelectRecebimentoSub('pesagem-romaneio')
                }
                onBack={handleSelectHome}
              />
            )}

          {activeSection === 'gerenciar-acesso' &&
            effectivePermissions.includes('gerenciar-acesso') && (
              <GerenciarAcessoView
                currentSession={session}
                accounts={accounts}
                lastMidnightSave={lastMidnightSave}
                onSaveAccounts={onSaveAccounts}
                onBack={handleSelectHome}
              />
            )}

          {activeSection === 'configuracoes' &&
            effectivePermissions.includes('configuracoes') && (
              <ConfiguracoesView
                onBackupRestored={onBackupRestored}
                onBack={handleSelectHome}
              />
            )}

          {activeSection === 'sobre' &&
            effectivePermissions.includes('sobre') && (
              <SobreSistemaView onBack={handleSelectHome} />
            )}

          {activeSection === 'ajuda' &&
            effectivePermissions.includes('ajuda') && (
              <AjudaView
                onOpenPesagem={() =>
                  handleSelectRecebimentoSub('pesagem-romaneio')
                }
                onOpenPesagemManual={() =>
                  handleSelectRecebimentoSub('pesagem-manual')
                }
                onOpenRelatorios={() =>
                  handleSelectRecebimentoSub('relatorios-romaneios')
                }
                onOpenTara={() => handleSelectRecebimentoSub('tara')}
                onOpenCadastroProdutor={() =>
                  handleSelectCadastroSub('cadastro-produtor')
                }
                onOpenCadastroVariedade={() =>
                  handleSelectCadastroSub('cadastro-variedade')
                }
                onOpenConfiguracoes={handleSelectConfiguracoes}
                onBack={handleOpenRecebimentoFromCard}
              />
            )}

          {activeSection === 'sem-acesso' && (
            <section className="bg-white border border-[#DCE5DF] rounded-2xl p-8 text-center space-y-3">
              <h1 className="text-lg font-bold text-[#00421C]">
                Nenhum módulo liberado para esta conta
              </h1>
              <p className="text-sm text-[#4A6154]">
                Solicite a um administrador que libere suas abas e módulos na
                aba Gerenciar Acesso.
              </p>
              <button
                type="button"
                onClick={() => onLogout('manual')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#005221] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Voltar ao login</span>
              </button>
            </section>
          )}
        </main>

        {/* Rodapé discreto */}
        <footer className="border-t border-[#DCE5DF] bg-white px-4 sm:px-8 py-4">
          <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#5C7366]">
            <span>SAFCO WEIGHING · South American Fruit Company</span>
            <span>Linha Mais Papaya</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
