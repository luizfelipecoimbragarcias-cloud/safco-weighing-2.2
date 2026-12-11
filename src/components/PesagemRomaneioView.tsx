import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CornerDownLeft,
  Edit3,
  FileBarChart2,
  Play,
  Printer,
  RotateCcw,
  Save,
  Scale,
  Settings2,
  Trash2,
} from 'lucide-react';
import { EtiquetaLabelModal } from './EtiquetaLabelModal';
import { ProducerSearchSelect } from './ProducerSearchSelect';
import { applyHiddenDateShortcut } from '../utils/dateShortcuts';
import { downloadRomaneioLabelPdf } from '../utils/romaneioPdf';
import { saveStorageAndMirror } from '../utils/storageVault';
import {
  PalletEntry,
  ProducerItem,
  RomaneioRecord,
  TareDeductionItem,
  TareItem,
  VarietyItem,
} from '../types/romaneio';

interface PesagemRomaneioViewProps {
  operatorName: string;
  tares: TareItem[];
  producers: ProducerItem[];
  varieties: VarietyItem[];
  savedRomaneios: RomaneioRecord[];
  onSaveRomaneio: (record: RomaneioRecord) => void;
  onPreviewQrPage: (record: RomaneioRecord) => void;
  onOpenRelatorios: () => void;
  onOpenTara: () => void;
  onOpenCadastroProdutor: () => void;
  onOpenCadastroVariedade: () => void;
  onBack: () => void;
}

const ACTIVE_ROMANEIO_KEY = 'safco_weighing_active_romaneio';
const PALLET_LIMIT = 14;

interface ActiveDraft {
  number: string;
  producerId: string;
  varietyId: string;
  harvestDate: string;
  defaultBoxCount: string;
  notes: string;
  isWeighing: boolean;
  continuedAfterLimit: boolean;
  pallets: PalletEntry[];
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDatePtBr(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getNextRomaneioNumber(saved: RomaneioRecord[]): string {
  let maxNum = saved.length;
  for (const item of saved) {
    const match = /^ROM-(\d+)$/i.exec((item.number || '').trim());
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `ROM-${String(maxNum + 1).padStart(4, '0')}`;
}

function formatWeight(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

function loadActiveDraft(fallbackNumber: string): ActiveDraft {
  const today = getTodayIsoDate();
  try {
    const raw = window.localStorage.getItem(ACTIVE_ROMANEIO_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ActiveDraft>;
      if (parsed && Array.isArray(parsed.pallets)) {
        return {
          number: parsed.number || fallbackNumber,
          producerId: parsed.producerId || '',
          varietyId: parsed.varietyId || '',
          harvestDate: parsed.harvestDate || today,
          defaultBoxCount: parsed.defaultBoxCount || '',
          notes: parsed.notes || '',
          isWeighing: Boolean(parsed.isWeighing),
          continuedAfterLimit: Boolean(parsed.continuedAfterLimit),
          pallets: parsed.pallets.map((p) => ({
            ...p,
            boxCount: typeof p.boxCount === 'number' ? p.boxCount : 0,
          })),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    number: fallbackNumber,
    producerId: '',
    varietyId: '',
    harvestDate: today,
    defaultBoxCount: '',
    notes: '',
    isWeighing: false,
    continuedAfterLimit: false,
    pallets: [],
  };
}

export function PesagemRomaneioView({
  operatorName,
  tares,
  producers,
  varieties,
  savedRomaneios,
  onSaveRomaneio,
  onPreviewQrPage,
  onOpenRelatorios,
  onOpenTara,
  onOpenCadastroProdutor,
  onOpenCadastroVariedade,
  onBack,
}: PesagemRomaneioViewProps) {
  const [draft, setDraft] = useState<ActiveDraft>(() =>
    loadActiveDraft(getNextRomaneioNumber(savedRomaneios)),
  );
  const [weightInput, setWeightInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Modais de confirmação operacional e impressão de etiqueta
  const [showOverLimitModal, setShowOverLimitModal] = useState(false);
  const [showEarlyFinishModal, setShowEarlyFinishModal] = useState(false);
  const [labelRecord, setLabelRecord] = useState<RomaneioRecord | null>(null);
  const [lastFinishedRecord, setLastFinishedRecord] =
    useState<RomaneioRecord | null>(null);

  const weightInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (draft.isWeighing && !showOverLimitModal && !showEarlyFinishModal) {
      weightInputRef.current?.focus();
    }
  }, [draft.isWeighing, showOverLimitModal, showEarlyFinishModal]);

  const selectedProducer = producers.find((p) => p.id === draft.producerId);
  const selectedVariety = varieties.find((v) => v.id === draft.varietyId);

  const activeTares = tares.filter((t) => t.active);

  const trimmedBoxes = draft.defaultBoxCount.trim();
  const romaneioBoxCount = /^\d+$/.test(trimmedBoxes)
    ? Number.parseInt(trimmedBoxes, 10)
    : 0;

  // Cada tara ativa calculada individualmente (descontada apenas do Valor Líquido)
  const tareBreakdown: TareDeductionItem[] = activeTares.map((t) => {
    const quantity =
      t.type === 'por_palete' ? draft.pallets.length : romaneioBoxCount;
    const totalKg = Math.round(t.weightKg * quantity * 100) / 100;
    return {
      id: t.id,
      name: t.name,
      type: t.type,
      unitWeightKg: t.weightKg,
      quantity,
      totalKg,
    };
  });

  const totalPalletTareKg =
    Math.round(
      tareBreakdown
        .filter((t) => t.type === 'por_palete')
        .reduce((sum, t) => sum + t.totalKg, 0) * 100,
    ) / 100;

  const totalBoxTareKg =
    Math.round(
      tareBreakdown
        .filter((t) => t.type === 'por_caixa')
        .reduce((sum, t) => sum + t.totalKg, 0) * 100,
    ) / 100;

  const totalTareKg =
    Math.round(
      tareBreakdown.reduce((sum, t) => sum + t.totalKg, 0) * 100,
    ) / 100;

  // Valor Bruto = soma exata dos paletes lançados (sem desconto de tara)
  const grossWeightKg =
    Math.round(
      draft.pallets.reduce((sum, item) => sum + item.weightKg, 0) * 100,
    ) / 100;

  // Valor Líquido = Valor Bruto - Taras individuais
  const netWeightKg =
    Math.round((grossWeightKg - totalTareKg) * 100) / 100;

  const persistDraft = (nextDraft: ActiveDraft) => {
    setDraft(nextDraft);
    saveStorageAndMirror(ACTIVE_ROMANEIO_KEY, JSON.stringify(nextDraft));
  };

  const nextPalletNumber =
    draft.pallets.length > 0
      ? draft.pallets[draft.pallets.length - 1].palletNumber + 1
      : 1;

  // Etapa 1 -> Etapa 2: Validar dados do romaneio e iniciar pesagem
  const handleStartWeighing = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    if (!draft.number.trim()) {
      setErrorMessage('Informe o nº do romaneio.');
      return;
    }
    if (!selectedProducer) {
      setErrorMessage('Selecione o nome do produtor.');
      return;
    }
    if (!selectedVariety) {
      setErrorMessage('Selecione a variedade.');
      return;
    }
    if (!draft.harvestDate) {
      setErrorMessage('Informe a data da colheita.');
      return;
    }

    const validBoxes = /^\d+$/.test(trimmedBoxes)
      ? Number.parseInt(trimmedBoxes, 10)
      : Number.NaN;
    if (!Number.isFinite(validBoxes) || validBoxes < 0) {
      setErrorMessage(
        'Informe a quantidade de caixas do romaneio (digite 0 se não houver).',
      );
      return;
    }

    setErrorMessage(null);
    persistDraft({
      ...draft,
      isWeighing: true,
    });
  };

  const handleBackToSetup = () => {
    setErrorMessage(null);
    persistDraft({
      ...draft,
      isWeighing: false,
    });
  };

  // Etapa 2: Lançar palete na tela da balança (tara NÃO diminui o valor bruto do palete)
  const handleAddPallet = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);
    setConfirmClear(false);

    const raw = weightInput.trim();
    const isValidDecimal = /^\d+([.,]\d+)?$/.test(raw);
    const parsedWeight = isValidDecimal
      ? Number.parseFloat(raw.replace(',', '.'))
      : Number.NaN;

    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setErrorMessage(
        'Digite um peso válido na balança antes de pressionar Enter.',
      );
      weightInputRef.current?.focus();
      return;
    }

    const palletGrossWeightKg = Math.round(parsedWeight * 0.95 * 100) / 100;

    const now = new Date();
    const recordedAt = now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const newEntry: PalletEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      palletNumber: nextPalletNumber,
      boxCount: 0,
      weightKg: palletGrossWeightKg,
      tareWeightKg: 0,
      tareSummary: '',
      recordedAt,
    };

    const nextPallets = [...draft.pallets, newEntry];
    const shouldAlertOverLimit =
      nextPallets.length === PALLET_LIMIT + 1 && !draft.continuedAfterLimit;

    persistDraft({
      ...draft,
      pallets: nextPallets,
    });
    setWeightInput('');
    setErrorMessage(null);

    if (shouldAlertOverLimit) {
      setShowOverLimitModal(true);
    } else {
      weightInputRef.current?.focus();
    }
  };

  // Resposta ao alerta de mais de 14 paletes
  const handleConfirmContinueOverLimit = () => {
    persistDraft({
      ...draft,
      continuedAfterLimit: true,
    });
    setShowOverLimitModal(false);
    weightInputRef.current?.focus();
  };

  const handleRejectPallet15 = () => {
    const keptPallets = draft.pallets.slice(0, PALLET_LIMIT).map((item, idx) => ({
      ...item,
      palletNumber: idx + 1,
    }));

    persistDraft({
      ...draft,
      continuedAfterLimit: false,
      pallets: keptPallets,
    });
    setShowOverLimitModal(false);
    setStatusMessage(
      'O palete #15 foi excluído. Mantidos os 14 paletes lançados.',
    );
    weightInputRef.current?.focus();
  };

  const handleRemovePallet = (palletId: string) => {
    const filtered = draft.pallets
      .filter((item) => item.id !== palletId)
      .map((item, idx) => ({
        ...item,
        palletNumber: idx + 1,
      }));

    persistDraft({
      ...draft,
      continuedAfterLimit:
        filtered.length <= PALLET_LIMIT ? false : draft.continuedAfterLimit,
      pallets: filtered,
    });
    setConfirmClear(false);
    setStatusMessage(null);
    weightInputRef.current?.focus();
  };

  const handleClearPallets = () => {
    persistDraft({
      ...draft,
      continuedAfterLimit: false,
      pallets: [],
    });
    setConfirmClear(false);
    setStatusMessage(null);
    weightInputRef.current?.focus();
  };

  const finalizeAndSaveRomaneio = () => {
    if (!selectedProducer || !selectedVariety || !draft.harvestDate) {
      setErrorMessage(
        'Dados do romaneio incompletos. Verifique produtor, variedade e data da colheita.',
      );
      return;
    }

    if (netWeightKg <= 0) {
      setShowEarlyFinishModal(false);
      setErrorMessage(
        'O valor bruto dos paletes precisa ser maior que o total das taras para encerrar com valor líquido positivo.',
      );
      weightInputRef.current?.focus();
      return;
    }

    const romaneioNumber =
      draft.number.trim() || getNextRomaneioNumber(savedRomaneios);

    const newRecord: RomaneioRecord = {
      id: `${Date.now()}`,
      number: romaneioNumber,
      producerId: selectedProducer.id,
      producerName: selectedProducer.name,
      varietyId: selectedVariety.id,
      varietyName: selectedVariety.name,
      harvestDate: draft.harvestDate,
      notes: draft.notes.trim(),
      operator: operatorName,
      createdAt: new Date().toLocaleString('pt-BR'),
      pallets: draft.pallets,
      totalBoxes: romaneioBoxCount,
      grossWeightKg,
      palletTareKg: totalPalletTareKg,
      boxTareKg: totalBoxTareKg,
      totalTareKg,
      tareBreakdown,
      totalWeightKg: netWeightKg,
    };

    onSaveRomaneio(newRecord);
    const updatedList = [newRecord, ...savedRomaneios];

    const nextDraft: ActiveDraft = {
      number: getNextRomaneioNumber(updatedList),
      producerId: '',
      varietyId: '',
      harvestDate: getTodayIsoDate(),
      defaultBoxCount: '',
      notes: '',
      isWeighing: false,
      continuedAfterLimit: false,
      pallets: [],
    };
    persistDraft(nextDraft);
    setWeightInput('');
    setErrorMessage(null);
    setConfirmClear(false);
    setShowEarlyFinishModal(false);
    setLastFinishedRecord(newRecord);
    setLabelRecord(newRecord);
    setStatusMessage(
      `Romaneio ${romaneioNumber} (${selectedProducer.name} · ${selectedVariety.name}) finalizado e enviado para Relatórios — Bruto: ${formatWeight(newRecord.grossWeightKg)} kg · Taras: ${formatWeight(newRecord.totalTareKg)} kg · Líquido: ${formatWeight(newRecord.totalWeightKg)} kg.`,
    );
  };

  const handleClickFinishWeighing = () => {
    setErrorMessage(null);
    if (draft.pallets.length === 0) {
      setErrorMessage('Lance ao menos um palete antes de encerrar a pesagem.');
      weightInputRef.current?.focus();
      return;
    }

    if (draft.pallets.length < PALLET_LIMIT) {
      setShowEarlyFinishModal(true);
      return;
    }

    finalizeAndSaveRomaneio();
  };

  // =========================================================================
  // ETAPA 1: Somente a parte de lançamento / cadastro dos dados do romaneio
  // =========================================================================
  if (!draft.isWeighing) {
    return (
      <section className="space-y-6">
        <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-xl bg-[#005221]/8 text-[#005221] flex items-center justify-center shrink-0">
              <Scale className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#0090DA]">
                Módulo 1 · Recebimento da fruta
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
                Pesagem de romaneio
              </h1>
              <p className="text-sm text-[#4A6154]">
                Preencha os dados do romaneio e clique em{' '}
                <strong className="font-semibold text-[#112218]">
                  Começar pesagem
                </strong>{' '}
                para abrir a balança.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar às opções</span>
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#005221]/25 bg-[#005221]/5 px-4 py-3 text-sm text-[#00421C]"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#005221] shrink-0" />
              <span>{statusMessage}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
              {lastFinishedRecord && (
                <button
                  type="button"
                  onClick={() => setLabelRecord(lastFinishedRecord)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#005221]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#00421C] hover:bg-[#F6F8F7] whitespace-nowrap cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-[#0090DA]" />
                  <span>Imprimir etiqueta</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenRelatorios}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#005221] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00421C] whitespace-nowrap cursor-pointer"
              >
                <FileBarChart2 className="h-3.5 w-3.5 text-[#F47900]" />
                <span>Ver relatório e PDF</span>
              </button>
            </div>
          </div>
        )}

        <div className="max-w-3xl mx-auto bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2EF] pb-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-[#00421C]">
                Dados de lançamento do romaneio
              </h2>
              <p className="text-xs text-[#5C7366]">
                Informe todas as informações abaixo antes de iniciar a pesagem na
                balança.
              </p>
            </div>
            {draft.pallets.length > 0 && (
              <span className="font-mono tabular-nums text-xs font-semibold text-[#F47900]">
                {draft.pallets.length}{' '}
                {draft.pallets.length === 1
                  ? 'palete já lançado'
                  : 'paletes já lançados'}
              </span>
            )}
          </div>

          <form onSubmit={handleStartWeighing} noValidate className="space-y-5">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#E61910]/25 bg-[#E61910]/5 px-4 py-3 text-sm text-[#B8140C]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="romaneio-number"
                  className="block text-xs font-medium text-[#112218]"
                >
                  Nº do romaneio
                </label>
                <input
                  id="romaneio-number"
                  type="text"
                  value={draft.number}
                  onChange={(e) => {
                    persistDraft({ ...draft, number: e.target.value });
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="ROM-0001"
                  className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="harvest-date"
                  className="block text-xs font-medium text-[#112218]"
                >
                  Data da colheita
                </label>
                <input
                  id="harvest-date"
                  type="date"
                  value={draft.harvestDate}
                  onKeyDown={(e) =>
                    applyHiddenDateShortcut(e, (nextDate) => {
                      persistDraft({ ...draft, harvestDate: nextDate });
                      if (errorMessage) setErrorMessage(null);
                    })
                  }
                  onChange={(e) => {
                    persistDraft({ ...draft, harvestDate: e.target.value });
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3 text-sm font-mono text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="default-boxes"
                  className="block text-xs font-medium text-[#112218]"
                >
                  Quantidade de caixas
                </label>
                <input
                  id="default-boxes"
                  type="text"
                  inputMode="numeric"
                  value={draft.defaultBoxCount}
                  onChange={(e) => {
                    persistDraft({ ...draft, defaultBoxCount: e.target.value });
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Ex.: 560"
                  className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono tabular-nums font-semibold text-[#112218] placeholder:text-[#9AAEA3] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="producer-select"
                    className="block text-xs font-medium text-[#112218]"
                  >
                    Nome do produtor
                  </label>
                  <button
                    type="button"
                    onClick={onOpenCadastroProdutor}
                    className="text-xs font-medium text-[#0090DA] hover:text-[#006FA8] hover:underline cursor-pointer"
                  >
                    Cadastrar produtor
                  </button>
                </div>
                <ProducerSearchSelect
                  id="producer-select"
                  producers={producers}
                  value={draft.producerId}
                  onChange={(producerId) => {
                    persistDraft({ ...draft, producerId });
                    if (errorMessage) setErrorMessage(null);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="variety-select"
                    className="block text-xs font-medium text-[#112218]"
                  >
                    Variedade
                  </label>
                  <button
                    type="button"
                    onClick={onOpenCadastroVariedade}
                    className="text-xs font-medium text-[#0090DA] hover:text-[#006FA8] hover:underline cursor-pointer"
                  >
                    Cadastrar variedade
                  </button>
                </div>
                <select
                  id="variety-select"
                  value={draft.varietyId}
                  onChange={(e) => {
                    persistDraft({ ...draft, varietyId: e.target.value });
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3 text-sm text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                >
                  <option value="">
                    {varieties.length === 0
                      ? 'Nenhuma variedade cadastrada'
                      : 'Selecione a variedade'}
                  </option>
                  {varieties.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.code ? `${v.name} (${v.code})` : v.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Resumo das Taras Ativas */}
            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#00421C]">
                  Taras ativas (descontadas somente do valor líquido)
                </span>
                <button
                  type="button"
                  onClick={onOpenTara}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0090DA] hover:text-[#006FA8] hover:underline cursor-pointer"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  <span>Gerenciar taras</span>
                </button>
              </div>

              {activeTares.length === 0 ? (
                <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] px-4 py-3 text-xs text-[#4A6154]">
                  Nenhuma tara ativa no momento.
                </div>
              ) : (
                <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] divide-y divide-[#E4ECE7] text-xs">
                  {activeTares.map((t) => (
                    <div
                      key={t.id}
                      className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="text-[#4A6154]">
                        <strong className="font-medium text-[#112218]">
                          {t.name}
                        </strong>{' '}
                        ·{' '}
                        {t.type === 'por_palete'
                          ? 'Por palete'
                          : 'Por quantidade de caixas'}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#00421C]">
                        {t.type === 'por_palete'
                          ? `${formatWeight(t.weightKg)} kg / palete`
                          : `${romaneioBoxCount} × ${formatWeight(t.weightKg)} kg = ${formatWeight(Math.round(t.weightKg * romaneioBoxCount * 100) / 100)} kg`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full min-h-[50px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#005221] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#00421C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
              >
                <Play className="h-4 w-4 text-[#F47900]" />
                <span>
                  {draft.pallets.length > 0
                    ? 'Continuar pesagem na balança'
                    : 'Começar pesagem'}
                </span>
              </button>
            </div>
          </form>
        </div>

        {labelRecord && (
          <EtiquetaLabelModal
            record={labelRecord}
            title={`Romaneio ${labelRecord.number} encerrado!`}
            subtitle="Deseja imprimir a etiqueta 10×15 cm em pé na impressora padrão do PC?"
            onClose={() => setLabelRecord(null)}
            onPreviewQrPage={onPreviewQrPage}
            onDownloadLabelPdf={downloadRomaneioLabelPdf}
          />
        )}
      </section>
    );
  }

  // =========================================================================
  // ETAPA 2: Tela de Balança Grande + Lista de Paletes Um por Um ao lado
  // =========================================================================
  return (
    <section className="space-y-6">
      {/* Faixa compacta com os dados do romaneio em pesagem */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="font-mono font-bold text-[#00421C]">
            {draft.number}
          </span>
          <span aria-hidden="true" className="text-[#86998E]">
            ·
          </span>
          <span className="font-medium text-[#112218]">
            {selectedProducer?.name || 'Produtor'}
          </span>
          <span aria-hidden="true" className="text-[#86998E]">
            ·
          </span>
          <span className="text-[#4A6154]">
            {selectedVariety?.name || 'Variedade'}
          </span>
          <span aria-hidden="true" className="text-[#86998E]">
            ·
          </span>
          <span className="font-mono tabular-nums text-xs text-[#5C7366]">
            Colheita: {formatDatePtBr(draft.harvestDate)}
          </span>
          <span aria-hidden="true" className="text-[#86998E]">
            ·
          </span>
          <span className="font-mono tabular-nums text-xs font-semibold text-[#005221]">
            {romaneioBoxCount} caixas
          </span>
        </div>

        <button
          type="button"
          onClick={handleBackToSetup}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A6154] hover:bg-[#F6F8F7] hover:text-[#112218] whitespace-nowrap cursor-pointer"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Editar dados do romaneio</span>
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[#005221]/25 bg-[#005221]/5 px-4 py-3 text-sm text-[#00421C]"
        >
          <CheckCircle2 className="h-4 w-4 text-[#005221] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Visor Grande da Balança */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleAddPallet}
            noValidate
            className="bg-[#0B1F13] border border-[#1E3B29] rounded-2xl p-6 sm:p-8 text-white space-y-6"
          >
            {/* Cabeçalho do Indicador */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Scale className="h-5 w-5 text-[#F47900]" />
                <span className="font-display text-sm font-semibold tracking-wide text-[#B7DAC6]">
                  Balança de Recebimento
                </span>
              </div>
              <span className="font-mono tabular-nums text-sm font-bold text-[#8FC7A8]">
                Palete #{String(nextPalletNumber).padStart(2, '0')}
              </span>
            </div>

            {/* Visor Digital Grande */}
            <div className="rounded-xl bg-[#06120B] border border-[#1C3827] px-5 py-6 sm:px-7 sm:py-8">
              <label
                htmlFor="scale-weight-input"
                className="block text-xs font-medium text-[#8FC7A8] mb-2"
              >
                Digite o peso do palete e pressione Enter
              </label>

              <div className="flex items-baseline gap-3">
                <input
                  ref={weightInputRef}
                  id="scale-weight-input"
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={weightInput}
                  onChange={(e) => {
                    setWeightInput(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="0,0"
                  className="w-full bg-transparent font-mono tabular-nums font-bold text-5xl sm:text-6xl lg:text-7xl tracking-tight text-white placeholder:text-[#284D37] focus:outline-none"
                />
                <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#8FC7A8] shrink-0">
                  kg
                </span>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#E61910]/40 bg-[#E61910]/15 px-4 py-3 text-xs text-[#FFD6D4]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#FF6B64]" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Rodapé do indicador */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="text-xs text-[#B7DAC6]">
                O peso lançado entra no{' '}
                <strong className="text-white">Valor Bruto</strong>; as taras
                são descontadas no{' '}
                <strong className="text-white">Valor Líquido</strong>.
              </div>

              <button
                type="submit"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] hover:bg-[#00682A] px-6 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CornerDownLeft className="h-4 w-4 text-[#F47900]" />
                <span>Lançar palete (Enter)</span>
              </button>
            </div>
          </form>

          {/* Resumo Completo: Valor Bruto -> Taras -> Valor Líquido */}
          <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#00421C]">
                Totais do romaneio
              </h2>
              <span className="font-mono tabular-nums text-xs text-[#5C7366]">
                {draft.pallets.length}{' '}
                {draft.pallets.length === 1 ? 'palete' : 'paletes'} ·{' '}
                {romaneioBoxCount} caixas
              </span>
            </div>

            <dl className="divide-y divide-[#EEF2EF] text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#4A6154]">Valor Bruto lançado</dt>
                <dd className="font-mono tabular-nums font-bold text-[#112218]">
                  {formatWeight(grossWeightKg)} kg
                </dd>
              </div>

              {tareBreakdown.length === 0 ? (
                <div className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <dt className="text-[#5C7366]">Taras ativas</dt>
                  <dd className="font-mono tabular-nums text-[#4A6154]">
                    0,0 kg
                  </dd>
                </div>
              ) : (
                tareBreakdown.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <dt className="text-[#5C7366]">
                      <span className="font-medium text-[#112218]">
                        {item.name}
                      </span>{' '}
                      <span className="font-mono tabular-nums">
                        ({item.quantity}{' '}
                        {item.type === 'por_palete' ? 'pal.' : 'cx'} ×{' '}
                        {formatWeight(item.unitWeightKg)} kg)
                      </span>
                    </dt>
                    <dd className="font-mono tabular-nums font-medium text-[#4A6154] shrink-0">
                      {item.totalKg > 0
                        ? `- ${formatWeight(item.totalKg)} kg`
                        : '0,0 kg'}
                    </dd>
                  </div>
                ))
              )}

              <div className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <dt className="font-medium text-[#4A6154]">Total de taras</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#B8140C]">
                  {totalTareKg > 0
                    ? `- ${formatWeight(totalTareKg)} kg`
                    : '0,0 kg'}
                </dd>
              </div>

              <div className="pt-3 flex items-center justify-between gap-4">
                <dt className="text-base font-bold text-[#00421C]">
                  Valor Líquido
                </dt>
                <dd className="text-2xl font-mono tabular-nums font-bold text-[#005221]">
                  {formatWeight(netWeightKg)} kg
                </dd>
              </div>
            </dl>

            <div className="pt-2 border-t border-[#EEF2EF] flex justify-end">
              <button
                type="button"
                onClick={handleClickFinishWeighing}
                className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#F47900] hover:bg-[#DB6D00] px-6 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005221]"
              >
                <Save className="h-4 w-4" />
                <span>Encerrar pesagem</span>
              </button>
            </div>
          </div>
        </div>

        {/* Lista Lateral de Paletes Lançados Um por Um */}
        <div className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#EEF2EF] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#00421C]">
                Paletes pesados (Bruto)
              </h2>
              <p className="text-xs text-[#5C7366] font-mono tabular-nums">
                {draft.pallets.length} de {PALLET_LIMIT} paletes
              </p>
            </div>

            {draft.pallets.length > 0 && (
              <div>
                {confirmClear ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleClearPallets}
                      className="rounded-lg bg-[#E61910] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#C9140C] cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="rounded-lg border border-[#DCE5DF] px-2.5 py-1 text-xs font-medium text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5DF] px-2.5 py-1 text-xs font-medium text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Limpar</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {draft.pallets.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#112218]">
                Aguardando 1º palete
              </p>
              <p className="text-xs text-[#5C7366]">
                Cada palete lançado na balança aparecerá aqui em ordem.
              </p>
            </div>
          ) : (
            <div className="max-h-[520px] overflow-y-auto divide-y divide-[#EEF2EF]">
              {draft.pallets.map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F6F8F7]/70 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#00421C]">
                      Palete #{String(item.palletNumber).padStart(2, '0')}
                    </span>
                    <p className="text-[11px] text-[#7A8F82] font-mono tabular-nums">
                      {item.recordedAt}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-bold text-[#112218]">
                      {formatWeight(item.weightKg)} kg
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemovePallet(item.id)}
                      aria-label={`Remover Palete ${item.palletNumber}`}
                      className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-[#5C7366] hover:bg-[#E61910]/10 hover:text-[#E61910] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Alerta ao ultrapassar 14 paletes */}
      {showOverLimitModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="over-limit-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#DCE5DF] p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-[#F47900]/12 text-[#F47900] flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h2
                  id="over-limit-title"
                  className="text-lg font-bold text-[#00421C]"
                >
                  Atenção: 14 paletes atingidos
                </h2>
                <p className="text-sm text-[#4A6154] leading-relaxed">
                  Já foram pesados 14 paletes. Deseja continuar pesando mais
                  paletes neste romaneio?
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleRejectPallet15}
                className="min-h-[42px] rounded-xl border border-[#E61910]/30 bg-[#E61910]/6 px-4 py-2 text-sm font-semibold text-[#B8140C] hover:bg-[#E61910]/12 cursor-pointer"
              >
                Não, excluir palete #15
              </button>
              <button
                type="button"
                onClick={handleConfirmContinueOverLimit}
                className="min-h-[42px] rounded-xl bg-[#005221] px-5 py-2 text-sm font-semibold text-white hover:bg-[#00421C] cursor-pointer"
              >
                Sim, continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirmação ao encerrar antes de 14 paletes */}
      {showEarlyFinishModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="early-finish-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#DCE5DF] p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-[#F47900]/12 text-[#F47900] flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h2
                  id="early-finish-title"
                  className="text-lg font-bold text-[#00421C]"
                >
                  Encerrar pesagem antes de 14 paletes?
                </h2>
                <p className="text-sm text-[#4A6154] leading-relaxed">
                  Foram pesados{' '}
                  <strong className="font-semibold text-[#112218]">
                    {draft.pallets.length}{' '}
                    {draft.pallets.length === 1 ? 'palete' : 'paletes'}
                  </strong>{' '}
                  até o momento (abaixo de 14 paletes). Tem certeza que deseja
                  encerrar a pesagem?
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowEarlyFinishModal(false)}
                className="min-h-[42px] rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-sm font-semibold text-[#112218] hover:bg-[#F6F8F7] cursor-pointer"
              >
                Voltar à pesagem
              </button>
              <button
                type="button"
                onClick={finalizeAndSaveRomaneio}
                className="min-h-[42px] rounded-xl bg-[#F47900] px-5 py-2 text-sm font-semibold text-white hover:bg-[#DB6D00] cursor-pointer"
              >
                Sim, encerrar pesagem
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
