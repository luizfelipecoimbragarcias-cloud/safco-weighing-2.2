import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CornerDownLeft,
  FileBarChart2,
  PackageMinus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Trash2,
} from 'lucide-react';
import {
  DiscardControlRecord,
  DiscardEntry,
  DiscardTareConfig,
} from '../types/discard';
import { RomaneioRecord, TareItem } from '../types/romaneio';
import {
  addDiscardEntry,
  calculateDiscardSummary,
  calculateEntryTareAndNet,
  computeGlobalDiscardTotals,
  deriveDefaultTareConfigFromActiveTares,
  parseBoxCountInput,
  parseNonNegativeDecimalInput,
  parseWeightInput,
  removeDiscardEntry,
} from '../utils/discardControl';
import {
  DISCARD_DRAFT_STORAGE_KEY,
  saveStorageAndMirror,
} from '../utils/storageVault';

interface ControleDescarteViewProps {
  romaneios: RomaneioRecord[];
  tares: TareItem[];
  discardRecords: Record<string, DiscardControlRecord>;
  onSaveDiscardRecord: (record: DiscardControlRecord) => void;
  onClearDiscardRecord: (romaneioId: string) => void;
  onOpenPesagem: () => void;
  onBack: () => void;
}

type FilterMode = 'todos' | 'com_descarte' | 'sem_descarte';
type DiscardSubModule = 'lancamento' | 'relatorio';

const DISCARD_TARA_CONFIG_KEY = 'safco_weighing_discard_tara_config';

function formatWeight(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

function formatTareValue(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 3,
  });
}

function formatInputDecimal(value: number): string {
  if (!value) return '';
  return String(value).replace('.', ',');
}

function formatPercent(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

function formatDatePtBr(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function loadSavedDiscardTareConfig(
  activeTares: ReadonlyArray<TareItem>,
): DiscardTareConfig {
  const fallback = deriveDefaultTareConfigFromActiveTares(activeTares);
  try {
    const raw = window.localStorage.getItem(DISCARD_TARA_CONFIG_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DiscardTareConfig>;
    return {
      palletJackKg:
        typeof parsed.palletJackKg === 'number' && parsed.palletJackKg >= 0
          ? parsed.palletJackKg
          : fallback.palletJackKg,
      palletKg:
        typeof parsed.palletKg === 'number' && parsed.palletKg >= 0
          ? parsed.palletKg
          : fallback.palletKg,
      boxUnitKg:
        typeof parsed.boxUnitKg === 'number' && parsed.boxUnitKg >= 0
          ? parsed.boxUnitKg
          : fallback.boxUnitKg,
    };
  } catch {
    return fallback;
  }
}

function loadSavedDiscardDraft(): {
  activeModule: DiscardSubModule;
  selectedRomaneioId: string;
  weightInput: string;
  boxesInput: string;
  reasonInput: string;
  includePalletJack: boolean;
  includePallet: boolean;
} {
  try {
    const raw = window.localStorage.getItem(DISCARD_DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return {
        activeModule:
          parsed.activeModule === 'relatorio' ? 'relatorio' : 'lancamento',
        selectedRomaneioId:
          typeof parsed.selectedRomaneioId === 'string'
            ? parsed.selectedRomaneioId
            : '',
        weightInput:
          typeof parsed.weightInput === 'string' ? parsed.weightInput : '',
        boxesInput:
          typeof parsed.boxesInput === 'string' ? parsed.boxesInput : '',
        reasonInput:
          typeof parsed.reasonInput === 'string' ? parsed.reasonInput : '',
        includePalletJack:
          typeof parsed.includePalletJack === 'boolean'
            ? parsed.includePalletJack
            : true,
        includePallet:
          typeof parsed.includePallet === 'boolean'
            ? parsed.includePallet
            : true,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    activeModule: 'lancamento',
    selectedRomaneioId: '',
    weightInput: '',
    boxesInput: '',
    reasonInput: '',
    includePalletJack: true,
    includePallet: true,
  };
}

export function ControleDescarteView({
  romaneios,
  tares,
  discardRecords,
  onSaveDiscardRecord,
  onClearDiscardRecord,
  onOpenPesagem,
  onBack,
}: ControleDescarteViewProps) {
  const [initialDraft] = useState(() => loadSavedDiscardDraft());
  const [activeModule, setActiveModule] = useState<DiscardSubModule>(
    initialDraft.activeModule,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('todos');
  const [selectedRomaneioId, setSelectedRomaneioId] = useState<string>(() => {
    if (
      initialDraft.selectedRomaneioId &&
      romaneios.some((r) => r.id === initialDraft.selectedRomaneioId)
    ) {
      return initialDraft.selectedRomaneioId;
    }
    return romaneios.length > 0 ? romaneios[0].id : '';
  });

  // Configuração isolada das taras aplicadas no Controle de Descarte
  const [tareConfig, setTareConfig] = useState<DiscardTareConfig>(() =>
    loadSavedDiscardTareConfig(tares),
  );
  const [palletJackInput, setPalletJackInput] = useState<string>(() =>
    formatInputDecimal(loadSavedDiscardTareConfig(tares).palletJackKg),
  );
  const [palletTareInput, setPalletTareInput] = useState<string>(() =>
    formatInputDecimal(loadSavedDiscardTareConfig(tares).palletKg),
  );
  const [boxUnitTareInput, setBoxUnitTareInput] = useState<string>(() =>
    formatInputDecimal(loadSavedDiscardTareConfig(tares).boxUnitKg),
  );

  // Inputs de lançamento do palete de descarte atual
  const [weightInput, setWeightInput] = useState(initialDraft.weightInput);
  const [boxesInput, setBoxesInput] = useState(initialDraft.boxesInput);
  const [reasonInput, setReasonInput] = useState(initialDraft.reasonInput);
  const [includePalletJack, setIncludePalletJack] = useState(
    initialDraft.includePalletJack,
  );
  const [includePallet, setIncludePallet] = useState(
    initialDraft.includePallet,
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const weightInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveStorageAndMirror(
      DISCARD_DRAFT_STORAGE_KEY,
      JSON.stringify({
        activeModule,
        selectedRomaneioId,
        weightInput,
        boxesInput,
        reasonInput,
        includePalletJack,
        includePallet,
      }),
    );
  }, [
    activeModule,
    selectedRomaneioId,
    weightInput,
    boxesInput,
    reasonInput,
    includePalletJack,
    includePallet,
  ]);

  useEffect(() => {
    if (romaneios.length === 0) {
      if (selectedRomaneioId) setSelectedRomaneioId('');
      return;
    }
    const exists = romaneios.some((r) => r.id === selectedRomaneioId);
    if (!exists) {
      setSelectedRomaneioId(romaneios[0].id);
    }
  }, [romaneios, selectedRomaneioId]);

  const persistTareConfig = (next: DiscardTareConfig) => {
    setTareConfig(next);
    saveStorageAndMirror(DISCARD_TARA_CONFIG_KEY, JSON.stringify(next));
  };

  const handleTareFieldChange = (
    field: keyof DiscardTareConfig,
    rawValue: string,
  ) => {
    if (field === 'palletJackKg') setPalletJackInput(rawValue);
    if (field === 'palletKg') setPalletTareInput(rawValue);
    if (field === 'boxUnitKg') setBoxUnitTareInput(rawValue);
    if (errorMessage) setErrorMessage(null);

    const parsed = parseNonNegativeDecimalInput(rawValue);
    if (parsed !== null) {
      persistTareConfig({
        ...tareConfig,
        [field]: parsed,
      });
    }
  };

  const handleSyncActiveTares = () => {
    const activeDerived = deriveDefaultTareConfigFromActiveTares(tares);
    const nextConfig: DiscardTareConfig = {
      palletJackKg: tareConfig.palletJackKg,
      palletKg: activeDerived.palletKg,
      boxUnitKg: activeDerived.boxUnitKg,
    };
    persistTareConfig(nextConfig);
    setPalletTareInput(formatInputDecimal(nextConfig.palletKg));
    setBoxUnitTareInput(formatInputDecimal(nextConfig.boxUnitKg));
    setErrorMessage(null);
    setStatusMessage(
      `Taras ativas aplicadas: Palete ${formatTareValue(nextConfig.palletKg)} kg · Caixa ${formatTareValue(nextConfig.boxUnitKg)} kg.`,
    );
  };

  const hasActiveTares = useMemo(() => tares.some((t) => t.active), [tares]);

  const filteredRomaneios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return romaneios.filter((rec) => {
      const entries = discardRecords[rec.id]?.entries ?? [];
      if (filterMode === 'com_descarte' && entries.length === 0) return false;
      if (filterMode === 'sem_descarte' && entries.length > 0) return false;

      if (!q) return true;
      return (
        rec.number.toLowerCase().includes(q) ||
        rec.producerName.toLowerCase().includes(q) ||
        rec.varietyName.toLowerCase().includes(q)
      );
    });
  }, [romaneios, discardRecords, searchQuery, filterMode]);

  const selectedRomaneio =
    romaneios.find((r) => r.id === selectedRomaneioId) ?? null;

  const selectedEntries: DiscardEntry[] = selectedRomaneio
    ? (discardRecords[selectedRomaneio.id]?.entries ?? [])
    : [];

  const selectedSummary = useMemo(() => {
    if (!selectedRomaneio) {
      return calculateDiscardSummary(0, []);
    }
    return calculateDiscardSummary(
      selectedRomaneio.totalWeightKg,
      selectedEntries,
    );
  }, [selectedRomaneio, selectedEntries]);

  const globalTotals = useMemo(
    () => computeGlobalDiscardTotals(romaneios, discardRecords),
    [romaneios, discardRecords],
  );

  // Prévia em tempo real do palete sendo pesado agora
  const liveGrossParsed = parseWeightInput(weightInput);
  const liveBoxesParsed = parseBoxCountInput(boxesInput) ?? 0;
  const liveCalc = useMemo(
    () =>
      calculateEntryTareAndNet({
        grossWeightKg: liveGrossParsed ?? 0,
        palletJackKg: tareConfig.palletJackKg,
        palletKg: tareConfig.palletKg,
        boxCount: liveBoxesParsed,
        boxUnitKg: tareConfig.boxUnitKg,
        includePalletJack,
        includePallet,
      }),
    [
      liveGrossParsed,
      tareConfig.palletJackKg,
      tareConfig.palletKg,
      liveBoxesParsed,
      tareConfig.boxUnitKg,
      includePalletJack,
      includePallet,
    ],
  );

  const persistEntriesForSelected = (nextEntries: DiscardEntry[]) => {
    if (!selectedRomaneio) return;

    if (nextEntries.length === 0) {
      onClearDiscardRecord(selectedRomaneio.id);
      return;
    }

    const record: DiscardControlRecord = {
      romaneioId: selectedRomaneio.id,
      romaneioNumber: selectedRomaneio.number,
      producerName: selectedRomaneio.producerName,
      varietyName: selectedRomaneio.varietyName,
      harvestDate: selectedRomaneio.harvestDate,
      netWeightKg: selectedRomaneio.totalWeightKg,
      entries: nextEntries,
      updatedAt: new Date().toLocaleString('pt-BR'),
    };
    onSaveDiscardRecord(record);
  };

  const handleSelectRomaneio = (romaneioId: string) => {
    setSelectedRomaneioId(romaneioId);
    setWeightInput('');
    setBoxesInput('');
    setReasonInput('');
    setErrorMessage(null);
    setStatusMessage(null);
    setConfirmClear(false);
    window.setTimeout(() => {
      weightInputRef.current?.focus();
    }, 0);
  };

  const handleAddDiscard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedRomaneio) return;

    setStatusMessage(null);
    setConfirmClear(false);

    const parsedJack = parseNonNegativeDecimalInput(palletJackInput);
    const parsedPallet = parseNonNegativeDecimalInput(palletTareInput);
    const parsedBoxUnit = parseNonNegativeDecimalInput(boxUnitTareInput);

    if (parsedJack === null || parsedPallet === null || parsedBoxUnit === null) {
      setErrorMessage(
        'Confira os pesos das taras (paleteira, palete e caixa): informe valores válidos maiores ou iguais a zero.',
      );
      return;
    }

    const parsedWeight = parseWeightInput(weightInput);
    if (parsedWeight === null) {
      setErrorMessage(
        'Digite um peso bruto válido na balança (maior que zero) antes de lançar.',
      );
      weightInputRef.current?.focus();
      return;
    }

    const parsedBoxes = parseBoxCountInput(boxesInput);
    if (parsedBoxes === null) {
      setErrorMessage(
        'Informe uma quantidade inteira válida de caixas (ex.: 24 ou deixe vazio para 0).',
      );
      return;
    }

    const calculation = calculateEntryTareAndNet({
      grossWeightKg: parsedWeight,
      palletJackKg: parsedJack,
      palletKg: parsedPallet,
      boxCount: parsedBoxes,
      boxUnitKg: parsedBoxUnit,
      includePalletJack,
      includePallet,
    });

    if (calculation.netWeightKg <= 0) {
      setErrorMessage(
        `O peso bruto (${formatWeight(calculation.grossWeightKg)} kg) precisa ser maior que o total das taras descontadas (${formatWeight(calculation.totalTareKg)} kg) para gerar descarte líquido positivo.`,
      );
      weightInputRef.current?.focus();
      return;
    }

    const recordedAt = new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const nextEntries = addDiscardEntry(selectedEntries, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      calculation,
      reason: reasonInput,
      recordedAt,
    });

    persistEntriesForSelected(nextEntries);
    const nextSummary = calculateDiscardSummary(
      selectedRomaneio.totalWeightKg,
      nextEntries,
    );

    const launchedPalletNumber = String(nextEntries.length).padStart(2, '0');
    const nextPalletNumber = String(nextEntries.length + 1).padStart(2, '0');

    setWeightInput('');
    setBoxesInput('');
    setReasonInput('');
    setErrorMessage(null);
    setStatusMessage(
      `Palete #${launchedPalletNumber} lançado (${formatWeight(calculation.netWeightKg)} kg líq. · ${calculation.boxCount} cx) — Palete #${nextPalletNumber} liberado!`,
    );
    weightInputRef.current?.focus();
  };

  const handleRemoveEntry = (entryId: string) => {
    if (!selectedRomaneio) return;
    const nextEntries = removeDiscardEntry(selectedEntries, entryId);
    persistEntriesForSelected(nextEntries);
    setConfirmClear(false);
    setErrorMessage(null);
    setStatusMessage(null);
    weightInputRef.current?.focus();
  };

  const handleClearSelectedEntries = () => {
    if (!selectedRomaneio) return;
    onClearDiscardRecord(selectedRomaneio.id);
    setConfirmClear(false);
    setErrorMessage(null);
    setStatusMessage(
      `Todos os paletes de descarte do romaneio ${selectedRomaneio.number} foram removidos.`,
    );
    weightInputRef.current?.focus();
  };

  const utilizedBarPercent = Math.min(
    100,
    Math.max(0, selectedSummary.utilizedPercent),
  );
  const discardBarPercent = Math.min(
    100 - utilizedBarPercent,
    Math.max(0, selectedSummary.discardPercent),
  );

  return (
    <section className="space-y-3">
      {/* Cabeçalho com alternância clara entre os 2 módulos do Controle de Descarte */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#E61910]/10 text-[#E61910] flex items-center justify-center shrink-0">
            <PackageMinus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#00421C]">
                Controle de descarte
              </h1>
              <span className="text-xs font-medium text-[#0090DA]">
                · Aproveitamento e Perdas
              </span>
            </div>
            <p className="text-[11px] text-[#4A6154] truncate">
              {activeModule === 'lancamento'
                ? 'Selecione o romaneio e lance cada palete de descarte um por um.'
                : 'Consulte os totais, aproveitamento e histórico de paletes descartados.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Seletor dos 2 Módulos da Área Controle de Descarte */}
          <div
            role="tablist"
            aria-label="Módulos do controle de descarte"
            className="inline-grid grid-cols-2 gap-1 p-1 bg-[#F6F8F7] border border-[#DCE5DF] rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeModule === 'lancamento'}
              onClick={() => setActiveModule('lancamento')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeModule === 'lancamento'
                  ? 'bg-[#005221] text-white shadow-xs'
                  : 'text-[#4A6154] hover:text-[#112218]'
              }`}
            >
              <PackageMinus
                className={`h-3.5 w-3.5 ${
                  activeModule === 'lancamento'
                    ? 'text-[#F47900]'
                    : 'text-[#E61910]'
                }`}
              />
              <span>Lançar palete de descarte</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeModule === 'relatorio'}
              onClick={() => setActiveModule('relatorio')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeModule === 'relatorio'
                  ? 'bg-[#005221] text-white shadow-xs'
                  : 'text-[#4A6154] hover:text-[#112218]'
              }`}
            >
              <FileBarChart2
                className={`h-3.5 w-3.5 ${
                  activeModule === 'relatorio'
                    ? 'text-[#F47900]'
                    : 'text-[#0090DA]'
                }`}
              />
              <span>Relatório descarte</span>
              {globalTotals.totalDiscardPallets > 0 && (
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    activeModule === 'relatorio'
                      ? 'text-[#8FC7A8]'
                      : 'text-[#B8140C]'
                  }`}
                >
                  ({globalTotals.totalDiscardPallets})
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar</span>
          </button>
        </div>
      </div>

      {romaneios.length === 0 ? (
        <div className="bg-white border border-[#DCE5DF] rounded-2xl px-6 py-16 text-center space-y-4">
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-[#112218]">
              Nenhum romaneio disponível para controle de descarte
            </p>
            <p className="text-xs text-[#5C7366] max-w-md mx-auto leading-relaxed">
              Quando um romaneio for encerrado em{' '}
              <strong className="font-semibold text-[#112218]">
                Recebimento da fruta
              </strong>
              , ele aparecerá automaticamente aqui com o seu peso líquido para
              você anotar os descartes sem alterar nada nas demais abas.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPesagem}
            className="inline-flex items-center gap-2 rounded-xl bg-[#005221] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#00421C] cursor-pointer"
          >
            <Scale className="h-4 w-4 text-[#F47900]" />
            <span>Ir para Pesagem de romaneio</span>
          </button>
        </div>
      ) : activeModule === 'lancamento' ? (
        /* MÓDULO 1: Romaneios disponíveis + Taras + Lançar palete de descarte (um por um) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Coluna Esquerda: Romaneios disponíveis */}
          <div className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden flex flex-col">
            <div className="p-3.5 border-b border-[#EEF2EF] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#00421C]">
                  Romaneios disponíveis
                </h2>
                <span className="font-mono tabular-nums text-[11px] text-[#5C7366]">
                  {filteredRomaneios.length}/{romaneios.length}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C7366]" />
                  <input
                    type="text"
                    aria-label="Buscar romaneio"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar nº, produtor, variedade..."
                    className="w-full min-h-[34px] rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] pl-8 pr-2.5 text-xs text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#F6F8F7] rounded-lg border border-[#E6EDE8] shrink-0">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'com_descarte', label: 'Com desc.' },
                      { id: 'sem_descarte', label: 'Sem desc.' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterMode(tab.id)}
                      className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        filterMode === tab.id
                          ? 'bg-white text-[#00421C] shadow-xs font-semibold'
                          : 'text-[#5C7366] hover:text-[#112218]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredRomaneios.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-[#5C7366]">
                Nenhum romaneio encontrado para os filtros atuais.
              </div>
            ) : (
              <div className="max-h-[460px] lg:max-h-[505px] overflow-y-auto divide-y divide-[#EEF2EF]">
                {filteredRomaneios.map((rec) => {
                  const entries = discardRecords[rec.id]?.entries ?? [];
                  const summary = calculateDiscardSummary(
                    rec.totalWeightKg,
                    entries,
                  );
                  const isSelected = rec.id === selectedRomaneioId;

                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => handleSelectRomaneio(rec.id)}
                      aria-pressed={isSelected}
                      className={`w-full px-4 py-3 text-left transition-colors cursor-pointer space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#005221] ${
                        isSelected
                          ? 'bg-[#005221]/8'
                          : 'bg-white hover:bg-[#F6F8F7]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-[#00421C]">
                          {rec.number}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#112218]">
                          Líq. {formatWeight(rec.totalWeightKg)} kg
                        </span>
                      </div>

                      <div className="text-xs text-[#4A6154] truncate">
                        <span className="font-medium text-[#112218]">
                          {rec.producerName}
                        </span>{' '}
                        · {rec.varietyName} · {formatDatePtBr(rec.harvestDate)}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                        {entries.length === 0 ? (
                          <span className="text-[#7A8F82]">
                            Sem descarte lançado
                          </span>
                        ) : (
                          <>
                            <span className="text-[#B8140C]">
                              Descarte: {formatWeight(summary.totalDiscardedKg)}{' '}
                              kg ({entries.length}p · {summary.totalDiscardBoxes}
                              cx)
                            </span>
                            <span className="font-semibold text-[#005221]">
                              Aprov.: {formatWeight(summary.utilizedKg)} kg
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Coluna Direita: Taras + Lançar palete de descarte (um por um) */}
          <div className="lg:col-span-7 space-y-3">
            {selectedRomaneio && (
              <>
                {/* Barra do Romaneio em pesagem + atalho para Relatório descarte */}
                <div className="bg-white border border-[#DCE5DF] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5C7366]">
                      <span className="font-mono font-bold text-xs text-[#00421C]">
                        {selectedRomaneio.number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#112218]">
                        {selectedRomaneio.producerName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedRomaneio.varietyName}</span>
                    </div>
                    <p className="text-[11px] text-[#5C7366] font-mono tabular-nums">
                      Líquido recebido: {formatWeight(selectedSummary.netWeightKg)} kg
                      {selectedEntries.length > 0 &&
                        ` · Lançado: ${selectedEntries.length} pal. (${formatWeight(selectedSummary.totalDiscardedKg)} kg)`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveModule('relatorio')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-3 py-1.5 text-xs font-semibold text-[#00421C] hover:bg-[#EEF2EF] whitespace-nowrap cursor-pointer"
                  >
                    <FileBarChart2 className="h-3.5 w-3.5 text-[#0090DA]" />
                    <span>Abrir Relatório descarte</span>
                  </button>
                </div>

                {/* Configuração das Taras do Descarte */}
                <div className="bg-white border border-[#DCE5DF] rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#00421C]">
                      Taras descontadas no descarte
                    </h3>
                    {hasActiveTares && (
                      <button
                        type="button"
                        onClick={handleSyncActiveTares}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-2.5 py-1 text-[11px] font-medium text-[#00421C] hover:bg-[#EEF2EF] whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3 text-[#0090DA]" />
                        <span>Puxar de Taras ativas</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label
                        htmlFor="tara-paleteira-input"
                        className="block text-[11px] font-medium text-[#112218]"
                      >
                        Paleteira (kg)
                      </label>
                      <div className="relative">
                        <input
                          id="tara-paleteira-input"
                          type="text"
                          inputMode="decimal"
                          value={palletJackInput}
                          onChange={(e) =>
                            handleTareFieldChange('palletJackKg', e.target.value)
                          }
                          placeholder="0,0"
                          className="w-full min-h-[36px] rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] pl-3 pr-8 text-xs font-mono tabular-nums font-semibold text-[#112218] placeholder:text-[#9AAEA3] focus:border-[#005221] focus:bg-white focus:outline-none"
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#5C7366]">
                          kg
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="tara-palete-input"
                        className="block text-[11px] font-medium text-[#112218]"
                      >
                        Palete (kg)
                      </label>
                      <div className="relative">
                        <input
                          id="tara-palete-input"
                          type="text"
                          inputMode="decimal"
                          value={palletTareInput}
                          onChange={(e) =>
                            handleTareFieldChange('palletKg', e.target.value)
                          }
                          placeholder="0,0"
                          className="w-full min-h-[36px] rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] pl-3 pr-8 text-xs font-mono tabular-nums font-semibold text-[#112218] placeholder:text-[#9AAEA3] focus:border-[#005221] focus:bg-white focus:outline-none"
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#5C7366]">
                          kg
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="tara-caixa-input"
                        className="block text-[11px] font-medium text-[#112218]"
                      >
                        Caixa unit. (kg)
                      </label>
                      <div className="relative">
                        <input
                          id="tara-caixa-input"
                          type="text"
                          inputMode="decimal"
                          value={boxUnitTareInput}
                          onChange={(e) =>
                            handleTareFieldChange('boxUnitKg', e.target.value)
                          }
                          placeholder="0,0"
                          className="w-full min-h-[36px] rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] pl-3 pr-8 text-xs font-mono tabular-nums font-semibold text-[#112218] placeholder:text-[#9AAEA3] focus:border-[#005221] focus:bg-white focus:outline-none"
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#5C7366]">
                          kg
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Formulário de Lançamento Palete a Palete */}
                <form
                  onSubmit={handleAddDiscard}
                  noValidate
                  className="bg-[#0B1F13] border border-[#1E3B29] rounded-2xl p-4 text-white space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PackageMinus className="h-4 w-4 text-[#F47900]" />
                      <span className="font-display text-sm font-semibold tracking-wide text-[#B7DAC6]">
                        Lançar palete de descarte (um por um)
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-bold text-[#8FC7A8]">
                      Palete #{String(selectedEntries.length + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                    <div className="sm:col-span-5 rounded-xl bg-[#06120B] border border-[#1C3827] px-3 py-2.5 flex flex-col justify-between">
                      <label
                        htmlFor="discard-weight-input"
                        className="block text-xs font-medium text-[#8FC7A8]"
                      >
                        Peso bruto na balança (kg)
                      </label>
                      <div className="flex items-baseline gap-1.5 pt-1">
                        <input
                          ref={weightInputRef}
                          id="discard-weight-input"
                          type="text"
                          inputMode="decimal"
                          value={weightInput}
                          onChange={(e) => {
                            setWeightInput(e.target.value);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          placeholder="0,0"
                          className="w-full bg-transparent font-mono tabular-nums font-bold text-3xl tracking-tight text-white placeholder:text-[#284D37] focus:outline-none"
                        />
                        <span className="font-mono text-xs font-semibold text-[#8FC7A8] shrink-0">
                          kg
                        </span>
                      </div>
                    </div>

                    <div className="sm:col-span-7 flex flex-col justify-between gap-2">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label
                            htmlFor="discard-boxes-input"
                            className="block text-xs font-medium text-[#B7DAC6]"
                          >
                            Qtd. caixas
                          </label>
                          <input
                            id="discard-boxes-input"
                            type="text"
                            inputMode="numeric"
                            value={boxesInput}
                            onChange={(e) => {
                              setBoxesInput(e.target.value);
                              if (errorMessage) setErrorMessage(null);
                            }}
                            placeholder="Ex.: 24"
                            className="w-full min-h-[38px] rounded-lg border border-[#254A34] bg-[#06120B] px-3 text-sm font-mono tabular-nums font-semibold text-white placeholder:text-[#4F785E] focus:border-[#F47900] focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="discard-reason-input"
                            className="block text-xs font-medium text-[#B7DAC6]"
                          >
                            Motivo (opcional)
                          </label>
                          <input
                            id="discard-reason-input"
                            type="text"
                            value={reasonInput}
                            onChange={(e) => setReasonInput(e.target.value)}
                            placeholder="Maduro, avaria..."
                            className="w-full min-h-[38px] rounded-lg border border-[#254A34] bg-[#06120B] px-3 text-xs text-white placeholder:text-[#4F785E] focus:border-[#F47900] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-[#06120B] border border-[#1C3827] px-3 py-1.5 text-xs text-[#B7DAC6]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={includePalletJack}
                            onChange={(e) =>
                              setIncludePalletJack(e.target.checked)
                            }
                            className="h-3.5 w-3.5 rounded border-[#254A34] accent-[#F47900] cursor-pointer"
                          />
                          <span>
                            Paleteira (
                            <span className="font-mono tabular-nums text-white">
                              {formatTareValue(tareConfig.palletJackKg)} kg
                            </span>
                            )
                          </span>
                        </label>

                        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={includePallet}
                            onChange={(e) => setIncludePallet(e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-[#254A34] accent-[#F47900] cursor-pointer"
                          />
                          <span>
                            Palete (
                            <span className="font-mono tabular-nums text-white">
                              {formatTareValue(tareConfig.palletKg)} kg
                            </span>
                            )
                          </span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Prévia ao vivo dos descontos do palete */}
                  <div className="rounded-lg bg-[#06120B] border border-[#1C3827] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[#8FC7A8]">
                      <span>
                        Bruto:{' '}
                        <strong className="text-white">
                          {formatWeight(liveCalc.grossWeightKg)} kg
                        </strong>
                      </span>
                      <span>
                        − Palet.: {formatWeight(liveCalc.palletJackTareKg)}
                      </span>
                      <span>
                        − Pal.: {formatWeight(liveCalc.palletTareKg)}
                      </span>
                      <span>
                        − Cx ({liveCalc.boxCount}×
                        {formatTareValue(liveCalc.boxUnitTareKg)}):{' '}
                        {formatWeight(liveCalc.boxTareKg)}
                      </span>
                    </div>
                    <div
                      className={`font-bold whitespace-nowrap ${
                        liveGrossParsed === null
                          ? 'text-[#8FC7A8]'
                          : liveCalc.netWeightKg > 0
                            ? 'text-[#8FC7A8]'
                            : 'text-[#FF6B64]'
                      }`}
                    >
                      {liveGrossParsed === null
                        ? `Taras: ${formatWeight(liveCalc.totalTareKg)} kg`
                        : `Líquido: ${formatWeight(liveCalc.netWeightKg)} kg`}
                    </div>
                  </div>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-[#E61910]/40 bg-[#E61910]/15 px-3 py-2 text-xs text-[#FFD6D4]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#FF6B64]" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {statusMessage && (
                    <div
                      role="status"
                      className="flex items-center gap-2 rounded-lg border border-[#8FC7A8]/30 bg-[#06120B] px-3 py-2 text-xs text-[#B7DAC6]"
                    >
                      <CheckCircle2 className="h-4 w-4 text-[#8FC7A8] shrink-0" />
                      <span className="truncate">{statusMessage}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#F47900] hover:bg-[#DB6D00] px-4 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap cursor-pointer"
                  >
                    <CornerDownLeft className="h-4 w-4" />
                    <span>Lançar palete e liberar próximo (Enter)</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : (
        /* MÓDULO 2: RELATÓRIO DESCARTE (Resumo global + aproveitamento + histórico de paletes) */
        <div className="space-y-3">
          {/* Resumo Numérico Global */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#DCE5DF] rounded-xl px-4 py-2.5 space-y-0.5">
              <p className="text-[11px] text-[#5C7366]">
                Romaneios no controle
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-lg font-mono tabular-nums font-bold text-[#00421C] whitespace-nowrap">
                  {globalTotals.romaneioCount}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#5C7366] text-right">
                  {globalTotals.romaneiosWithDiscardCount} c/ desc. ·{' '}
                  {globalTotals.totalDiscardPallets} pal. ·{' '}
                  {globalTotals.totalDiscardBoxes} cx
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded-xl px-4 py-2.5 space-y-0.5">
              <p className="text-[11px] text-[#5C7366]">Kg líquido recebido</p>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-lg font-mono tabular-nums font-bold text-[#112218] whitespace-nowrap">
                  {formatWeight(globalTotals.totalNetWeightKg)} kg
                </p>
                <p className="text-[11px] text-[#5C7366] text-right hidden sm:block">
                  Base original
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded-xl px-4 py-2.5 space-y-0.5">
              <p className="text-[11px] text-[#5C7366]">
                Total descartado (líq.)
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-lg font-mono tabular-nums font-bold text-[#B8140C] whitespace-nowrap">
                  {formatWeight(globalTotals.totalDiscardedKg)} kg
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#B8140C] text-right">
                  {formatPercent(globalTotals.discardPercent)}%
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded-xl px-4 py-2.5 space-y-0.5">
              <p className="text-[11px] text-[#5C7366]">Total aproveitado</p>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-lg font-mono tabular-nums font-bold text-[#005221] whitespace-nowrap">
                  {formatWeight(globalTotals.totalUtilizedKg)} kg
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#005221] text-right">
                  {formatPercent(globalTotals.utilizedPercent)}%
                </p>
              </div>
            </div>
          </div>

          {selectedRomaneio && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
              {/* Resultado de Aproveitamento x Descarte do Romaneio */}
              <div className="lg:col-span-6 space-y-3">
                <div className="bg-white border border-[#DCE5DF] rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2EF] pb-2.5">
                    <div className="min-w-0">
                      <label
                        htmlFor="relatorio-romaneio-select"
                        className="block text-[11px] font-medium text-[#5C7366]"
                      >
                        Romaneio em análise
                      </label>
                      <select
                        id="relatorio-romaneio-select"
                        value={selectedRomaneioId}
                        onChange={(e) => handleSelectRomaneio(e.target.value)}
                        className="mt-1 w-full sm:w-auto min-w-[260px] rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] px-2.5 py-1.5 text-xs font-semibold text-[#00421C] focus:border-[#005221] focus:bg-white focus:outline-none cursor-pointer"
                      >
                        {romaneios.map((rec) => {
                          const cnt =
                            discardRecords[rec.id]?.entries?.length ?? 0;
                          return (
                            <option key={rec.id} value={rec.id}>
                              {rec.number} — {rec.producerName} (
                              {rec.varietyName}) · {cnt} pal.
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveModule('lancamento')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#005221] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00421C] whitespace-nowrap cursor-pointer"
                    >
                      <PackageMinus className="h-3.5 w-3.5 text-[#F47900]" />
                      <span>Lançar mais paletes</span>
                    </button>
                  </div>

                  {/* 3 Cards de Resultado */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-[#F6F8F7] px-3 py-2.5 space-y-0.5">
                      <span className="block text-[11px] text-[#5C7366]">
                        Veio (Líquido)
                      </span>
                      <span className="block font-mono tabular-nums text-base font-bold text-[#112218] whitespace-nowrap">
                        {formatWeight(selectedSummary.netWeightKg)} kg
                      </span>
                      <span className="block font-mono tabular-nums text-[10px] text-[#5C7366]">
                        {selectedRomaneio.totalBoxes} cx receb.
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#E61910]/6 px-3 py-2.5 space-y-0.5">
                      <span className="block text-[11px] text-[#B8140C] font-medium">
                        Descartado (líq.)
                      </span>
                      <span className="block font-mono tabular-nums text-base font-bold text-[#B8140C] whitespace-nowrap">
                        {formatWeight(selectedSummary.totalDiscardedKg)} kg
                      </span>
                      <span className="block font-mono tabular-nums text-[10px] text-[#B8140C]">
                        {formatPercent(selectedSummary.discardPercent)}% ·{' '}
                        {selectedSummary.entryCount}p ·{' '}
                        {selectedSummary.totalDiscardBoxes}cx
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#005221]/6 px-3 py-2.5 space-y-0.5">
                      <span className="block text-[11px] text-[#00421C] font-medium">
                        Aproveitado
                      </span>
                      <span className="block font-mono tabular-nums text-base font-bold text-[#005221] whitespace-nowrap">
                        {formatWeight(selectedSummary.utilizedKg)} kg
                      </span>
                      <span className="block font-mono tabular-nums text-[10px] text-[#005221]">
                        {formatPercent(selectedSummary.utilizedPercent)}%
                      </span>
                    </div>
                  </div>

                  {/* Barra visual */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#4A6154]">
                      <span>
                        Aproveitado:{' '}
                        {formatPercent(selectedSummary.utilizedPercent)}%
                      </span>
                      <span>
                        Descarte:{' '}
                        {formatPercent(selectedSummary.discardPercent)}%
                      </span>
                    </div>
                    <div
                      className="h-2 w-full rounded-full bg-[#EEF2EF] overflow-hidden flex"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-[#005221] transition-all duration-200"
                        style={{ width: `${utilizedBarPercent}%` }}
                      />
                      <div
                        className="h-full bg-[#E61910] transition-all duration-200"
                        style={{ width: `${discardBarPercent}%` }}
                      />
                    </div>
                  </div>

                  {selectedSummary.exceededByKg > 0 && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#F47900]/40 bg-[#F47900]/10 px-3 py-2 text-xs text-[#7D3C00]"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#F47900]" />
                      <span>
                        Descarte ultrapassou o líquido em{' '}
                        <strong className="font-mono">
                          {formatWeight(selectedSummary.exceededByKg)} kg
                        </strong>
                        .
                      </span>
                    </div>
                  )}

                  {/* Quadro Final de Resultado */}
                  <div className="rounded-xl border border-[#EEF2EF] bg-[#F6F8F7] px-4 py-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#4A6154]">
                        Kg líquido do romaneio
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#112218]">
                        {formatWeight(selectedSummary.netWeightKg)} kg
                      </span>
                    </div>

                    {selectedSummary.totalGrossDiscardedKg > 0 && (
                      <div className="flex items-center justify-between gap-3 text-[#5C7366]">
                        <span>
                          Bruto descarte ({selectedSummary.entryCount} pal. ·{' '}
                          {selectedSummary.totalDiscardBoxes} cx)
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatWeight(selectedSummary.totalGrossDiscardedKg)}{' '}
                          kg
                        </span>
                      </div>
                    )}

                    {selectedSummary.totalTareKg > 0 && (
                      <div className="flex items-center justify-between gap-3 text-[#5C7366]">
                        <span>(-) Taras (paleteira + paletes + cx)</span>
                        <span className="font-mono tabular-nums">
                          - {formatWeight(selectedSummary.totalTareKg)} kg
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#B8140C]">
                        (-) Descarte líquido ({selectedSummary.entryCount}{' '}
                        {selectedSummary.entryCount === 1 ? 'palete' : 'paletes'}
                        )
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#B8140C]">
                        {selectedSummary.totalDiscardedKg > 0
                          ? `- ${formatWeight(selectedSummary.totalDiscardedKg)} kg`
                          : '0,0 kg'}
                      </span>
                    </div>

                    <div className="pt-1.5 border-t border-[#DCE5DF] flex items-center justify-between gap-3 text-xs font-bold text-[#005221]">
                      <span>(=) Total aproveitado</span>
                      <span className="font-mono tabular-nums">
                        {formatWeight(selectedSummary.utilizedKg)} kg (
                        {formatPercent(selectedSummary.utilizedPercent)}%)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Lista Detalhada de Paletes Lançados */}
              <div className="lg:col-span-6">
                <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-[#EEF2EF] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#00421C]">
                        Paletes em {selectedRomaneio.number}
                      </h3>
                      <p className="text-[11px] text-[#5C7366] font-mono tabular-nums">
                        {selectedEntries.length}{' '}
                        {selectedEntries.length === 1
                          ? 'palete registrado'
                          : 'paletes registrados'}{' '}
                        · {selectedSummary.totalDiscardBoxes}{' '}
                        {selectedSummary.totalDiscardBoxes === 1
                          ? 'caixa'
                          : 'caixas'}
                      </p>
                    </div>

                    {selectedEntries.length > 0 && (
                      <div>
                        {confirmClear ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={handleClearSelectedEntries}
                              className="rounded-lg bg-[#E61910] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#C9140C] cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClear(false)}
                              className="rounded-lg border border-[#DCE5DF] px-2.5 py-1 text-[11px] font-medium text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmClear(true)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5DF] px-2.5 py-1 text-[11px] font-medium text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Limpar</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {selectedEntries.length === 0 ? (
                    <div className="px-4 py-14 text-center space-y-2">
                      <p className="text-xs font-medium text-[#112218]">
                        Nenhum palete de descarte anotado
                      </p>
                      <p className="text-[11px] text-[#5C7366]">
                        Use o módulo Lançar palete de descarte para registrar os
                        paletes de {selectedRomaneio.number}.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-[410px] overflow-y-auto divide-y divide-[#EEF2EF]">
                      {selectedEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-[#F6F8F7]/70 transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono tabular-nums text-xs font-semibold text-[#00421C]">
                                Palete #{String(entry.sequence).padStart(2, '0')}
                              </span>
                              <span className="font-mono tabular-nums text-[11px] font-medium text-[#0090DA]">
                                {entry.boxCount} cx
                              </span>
                              {entry.reason && (
                                <>
                                  <span
                                    aria-hidden="true"
                                    className="text-[#86998E] text-[11px]"
                                  >
                                    ·
                                  </span>
                                  <span className="text-[11px] text-[#4A6154] truncate">
                                    {entry.reason}
                                  </span>
                                </>
                              )}
                            </div>

                            <p className="text-[11px] text-[#5C7366] font-mono tabular-nums leading-snug">
                              Bruto {formatWeight(entry.grossWeightKg)}
                              {entry.totalTareKg > 0 && (
                                <>
                                  {' '}
                                  − Taras {formatWeight(entry.totalTareKg)} (
                                  {[
                                    entry.palletJackTareKg > 0
                                      ? `Palet. ${formatWeight(entry.palletJackTareKg)}`
                                      : null,
                                    entry.palletTareKg > 0
                                      ? `Pal. ${formatWeight(entry.palletTareKg)}`
                                      : null,
                                    entry.boxTareKg > 0
                                      ? `${entry.boxCount}cx ${formatWeight(entry.boxTareKg)}`
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' + ')}
                                  )
                                </>
                              )}{' '}
                              · {entry.recordedAt}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono tabular-nums text-xs font-bold text-[#B8140C]">
                              {formatWeight(entry.weightKg)} kg
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveEntry(entry.id)}
                              aria-label={`Remover Palete #${String(entry.sequence).padStart(2, '0')}`}
                              className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-[#5C7366] hover:bg-[#E61910]/10 hover:text-[#E61910] transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
