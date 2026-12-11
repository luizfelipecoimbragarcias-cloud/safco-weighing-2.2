import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardEdit,
  FileBarChart2,
  Printer,
  Save,
} from 'lucide-react';
import { EtiquetaLabelModal } from './EtiquetaLabelModal';
import { ProducerSearchSelect } from './ProducerSearchSelect';
import { applyHiddenDateShortcut } from '../utils/dateShortcuts';
import { downloadRomaneioLabelPdf } from '../utils/romaneioPdf';
import {
  MANUAL_DRAFT_STORAGE_KEY,
  removeStorageAndMirror,
  saveStorageAndMirror,
} from '../utils/storageVault';
import {
  ProducerItem,
  RomaneioRecord,
  VarietyItem,
} from '../types/romaneio';

interface PesagemManualViewProps {
  operatorName: string;
  producers: ProducerItem[];
  varieties: VarietyItem[];
  savedRomaneios: RomaneioRecord[];
  onSaveRomaneio: (record: RomaneioRecord) => void;
  onPreviewQrPage: (record: RomaneioRecord) => void;
  onOpenRelatorios: () => void;
  onOpenCadastroProdutor: () => void;
  onOpenCadastroVariedade: () => void;
  onBack: () => void;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

interface ManualDraft {
  number: string;
  harvestDate: string;
  producerId: string;
  varietyId: string;
  palletCountInput: string;
  boxCountInput: string;
  netWeightInput: string;
}

function loadSavedManualDraft(fallbackNumber: string): ManualDraft {
  const today = getTodayIsoDate();
  try {
    const raw = window.localStorage.getItem(MANUAL_DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ManualDraft>;
      return {
        number: parsed.number || fallbackNumber,
        harvestDate: parsed.harvestDate || today,
        producerId: parsed.producerId || '',
        varietyId: parsed.varietyId || '',
        palletCountInput: parsed.palletCountInput || '',
        boxCountInput: parsed.boxCountInput || '',
        netWeightInput: parsed.netWeightInput || '',
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    number: fallbackNumber,
    harvestDate: today,
    producerId: '',
    varietyId: '',
    palletCountInput: '',
    boxCountInput: '',
    netWeightInput: '',
  };
}

export function PesagemManualView({
  operatorName,
  producers,
  varieties,
  savedRomaneios,
  onSaveRomaneio,
  onPreviewQrPage,
  onOpenRelatorios,
  onOpenCadastroProdutor,
  onOpenCadastroVariedade,
  onBack,
}: PesagemManualViewProps) {
  const [initialDraft] = useState(() =>
    loadSavedManualDraft(getNextRomaneioNumber(savedRomaneios)),
  );
  const [number, setNumber] = useState(initialDraft.number);
  const [harvestDate, setHarvestDate] = useState(initialDraft.harvestDate);
  const [producerId, setProducerId] = useState(initialDraft.producerId);
  const [varietyId, setVarietyId] = useState(initialDraft.varietyId);
  const [palletCountInput, setPalletCountInput] = useState(
    initialDraft.palletCountInput,
  );
  const [boxCountInput, setBoxCountInput] = useState(initialDraft.boxCountInput);
  const [netWeightInput, setNetWeightInput] = useState(
    initialDraft.netWeightInput,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [labelRecord, setLabelRecord] = useState<RomaneioRecord | null>(null);
  const [lastFinishedRecord, setLastFinishedRecord] =
    useState<RomaneioRecord | null>(null);

  useEffect(() => {
    const hasCustomContent =
      Boolean(producerId) ||
      Boolean(varietyId) ||
      Boolean(palletCountInput) ||
      Boolean(boxCountInput) ||
      Boolean(netWeightInput);
    if (!hasCustomContent && harvestDate === getTodayIsoDate()) {
      removeStorageAndMirror(MANUAL_DRAFT_STORAGE_KEY);
      return;
    }
    saveStorageAndMirror(
      MANUAL_DRAFT_STORAGE_KEY,
      JSON.stringify({
        number,
        harvestDate,
        producerId,
        varietyId,
        palletCountInput,
        boxCountInput,
        netWeightInput,
      }),
    );
  }, [
    number,
    harvestDate,
    producerId,
    varietyId,
    palletCountInput,
    boxCountInput,
    netWeightInput,
  ]);

  const selectedProducer = producers.find((p) => p.id === producerId);
  const selectedVariety = varieties.find((v) => v.id === varietyId);

  const trimmedPallets = palletCountInput.trim();
  const parsedPalletCount = /^\d+$/.test(trimmedPallets)
    ? Number.parseInt(trimmedPallets, 10)
    : 0;

  const trimmedBoxes = boxCountInput.trim();
  const parsedBoxCount = /^\d+$/.test(trimmedBoxes)
    ? Number.parseInt(trimmedBoxes, 10)
    : 0;

  const trimmedWeight = netWeightInput.trim();
  const isWeightValidDecimal = /^\d+([.,]\d+)?$/.test(trimmedWeight);
  const parsedNetWeight = isWeightValidDecimal
    ? Math.round(Number.parseFloat(trimmedWeight.replace(',', '.')) * 100) / 100
    : 0;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    if (!number.trim()) {
      setErrorMessage('Informe o nº do romaneio.');
      return;
    }
    if (!harvestDate) {
      setErrorMessage('Informe a data da colheita.');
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
    if (!/^\d+$/.test(trimmedPallets) || parsedPalletCount <= 0) {
      setErrorMessage('Informe uma quantidade de paletes válida (mínimo 1).');
      return;
    }
    if (!/^\d+$/.test(trimmedBoxes) || parsedBoxCount < 0) {
      setErrorMessage(
        'Informe a quantidade de caixas do romaneio (digite 0 se não houver).',
      );
      return;
    }
    if (!isWeightValidDecimal || parsedNetWeight <= 0) {
      setErrorMessage('Informe um Valor Líquido Final válido maior que zero.');
      return;
    }

    const romaneioNumber = number.trim();
    const newRecord: RomaneioRecord = {
      id: `${Date.now()}`,
      number: romaneioNumber,
      producerId: selectedProducer.id,
      producerName: selectedProducer.name,
      varietyId: selectedVariety.id,
      varietyName: selectedVariety.name,
      harvestDate,
      notes: '',
      operator: operatorName,
      createdAt: new Date().toLocaleString('pt-BR'),
      pallets: [],
      totalBoxes: parsedBoxCount,
      grossWeightKg: parsedNetWeight,
      palletTareKg: 0,
      boxTareKg: 0,
      totalTareKg: 0,
      tareBreakdown: [],
      totalWeightKg: parsedNetWeight,
      isManual: true,
      palletCount: parsedPalletCount,
    };

    onSaveRomaneio(newRecord);
    const updatedList = [newRecord, ...savedRomaneios];

    setNumber(getNextRomaneioNumber(updatedList));
    setHarvestDate(getTodayIsoDate());
    setProducerId('');
    setVarietyId('');
    setPalletCountInput('');
    setBoxCountInput('');
    setNetWeightInput('');
    setErrorMessage(null);
    setLastFinishedRecord(newRecord);
    setLabelRecord(newRecord);
    setStatusMessage(
      `Romaneio manual ${romaneioNumber} (${selectedProducer.name} · ${selectedVariety.name}) salvo e enviado para Relatórios — ${parsedPalletCount} paletes · ${parsedBoxCount} cx · Líquido Final: ${formatWeight(parsedNetWeight)} kg (sem descontos).`,
    );
  };

  return (
    <section className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#F47900]/10 text-[#F47900] flex items-center justify-center shrink-0">
            <ClipboardEdit className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0090DA]">
              Módulo 1 · Recebimento da fruta
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
              Pesagem manual de romaneio
            </h1>
            <p className="text-sm text-[#4A6154]">
              Informe diretamente a quantidade de paletes, caixas e o{' '}
              <strong className="font-semibold text-[#112218]">
                Valor Líquido Final
              </strong>{' '}
              integral, sem desconto de taras ou ajustes.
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

      {/* Formulário de Lançamento Manual */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-w-4xl mx-auto space-y-6"
      >
        <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#EEF2EF] pb-4 space-y-1">
            <h2 className="text-lg font-semibold text-[#00421C]">
              Dados do romaneio manual
            </h2>
            <p className="text-xs text-[#5C7366]">
              Nenhum valor de tara será descontado — o peso digitado abaixo será
              gravado exatamente como Valor Líquido Final.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#E61910]/25 bg-[#E61910]/5 px-4 py-3 text-sm text-[#B8140C]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-romaneio-number"
                className="block text-xs font-medium text-[#112218]"
              >
                Nº do romaneio
              </label>
              <input
                id="manual-romaneio-number"
                type="text"
                value={number}
                onChange={(e) => {
                  setNumber(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="ROM-0001"
                className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-harvest-date"
                className="block text-xs font-medium text-[#112218]"
              >
                Data da colheita
              </label>
              <input
                id="manual-harvest-date"
                type="date"
                value={harvestDate}
                onKeyDown={(e) =>
                  applyHiddenDateShortcut(e, (nextDate) => {
                    setHarvestDate(nextDate);
                    if (errorMessage) setErrorMessage(null);
                  })
                }
                onChange={(e) => {
                  setHarvestDate(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3 text-sm font-mono text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-pallet-count"
                className="block text-xs font-medium text-[#112218]"
              >
                Quantidade de paletes
              </label>
              <input
                id="manual-pallet-count"
                type="text"
                inputMode="numeric"
                value={palletCountInput}
                onChange={(e) => {
                  setPalletCountInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Ex.: 14"
                className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono tabular-nums font-semibold text-[#112218] placeholder:text-[#9AAEA3] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-box-count"
                className="block text-xs font-medium text-[#112218]"
              >
                Quantidade de caixas
              </label>
              <input
                id="manual-box-count"
                type="text"
                inputMode="numeric"
                value={boxCountInput}
                onChange={(e) => {
                  setBoxCountInput(e.target.value);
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
                  htmlFor="manual-producer-select"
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
                id="manual-producer-select"
                producers={producers}
                value={producerId}
                onChange={(selectedId) => {
                  setProducerId(selectedId);
                  if (errorMessage) setErrorMessage(null);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="manual-variety-select"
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
                id="manual-variety-select"
                value={varietyId}
                onChange={(e) => {
                  setVarietyId(e.target.value);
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
        </div>

        {/* Visor de Valor Líquido Final Direto */}
        <div className="bg-[#0B1F13] border border-[#1E3B29] rounded-2xl p-6 sm:p-8 text-white space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ClipboardEdit className="h-5 w-5 text-[#F47900]" />
              <span className="font-display text-sm font-semibold tracking-wide text-[#B7DAC6]">
                Valor Líquido Final Direto (Sem desconto de taras)
              </span>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#8FC7A8]">
              {parsedPalletCount > 0 ? `${parsedPalletCount} pal` : '0 pal'} ·{' '}
              {parsedBoxCount} cx
            </span>
          </div>

          <div className="rounded-xl bg-[#06120B] border border-[#1C3827] px-5 py-6 sm:px-7 sm:py-8">
            <label
              htmlFor="manual-net-weight-input"
              className="block text-xs font-medium text-[#8FC7A8] mb-2"
            >
              Digite o Valor Líquido Final do romaneio (kg)
            </label>

            <div className="flex items-baseline gap-3">
              <input
                id="manual-net-weight-input"
                type="text"
                inputMode="decimal"
                value={netWeightInput}
                onChange={(e) => {
                  setNetWeightInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="0,0"
                className="w-full bg-transparent font-mono tabular-nums font-bold text-5xl sm:text-6xl tracking-tight text-white placeholder:text-[#284D37] focus:outline-none"
              />
              <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#8FC7A8] shrink-0">
                kg
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="text-xs text-[#B7DAC6] space-y-0.5">
              <p>
                Valor gravado integralmente:{' '}
                <strong className="font-mono text-white">
                  {parsedNetWeight > 0
                    ? `${formatWeight(parsedNetWeight)} kg`
                    : '0,0 kg'}
                </strong>
              </p>
              <p className="text-[#8FC7A8]">
                Sem desconto de taras · Sem reduções no peso informado.
              </p>
            </div>

            <button
              type="submit"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#F47900] hover:bg-[#DB6D00] px-6 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>Encerrar pesagem manual</span>
            </button>
          </div>
        </div>
      </form>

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
