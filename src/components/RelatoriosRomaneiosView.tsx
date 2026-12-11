import { FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Eye,
  FileBarChart2,
  FileDown,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Scale,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { EtiquetaLabelModal } from './EtiquetaLabelModal';
import { ProducerSearchSelect } from './ProducerSearchSelect';
import { applyHiddenDateShortcut } from '../utils/dateShortcuts';
import {
  PalletEntry,
  ProducerItem,
  RomaneioRecord,
  TareDeductionItem,
  TareItem,
  VarietyItem,
} from '../types/romaneio';
import {
  downloadAllRomaneiosPdf,
  downloadRomaneioLabelPdf,
  downloadRomaneioPdf,
} from '../utils/romaneioPdf';

interface RelatoriosRomaneiosViewProps {
  romaneios: RomaneioRecord[];
  producers: ProducerItem[];
  varieties: VarietyItem[];
  tares: TareItem[];
  onUpdateRomaneio: (updated: RomaneioRecord) => void;
  onDeleteRomaneio: (id: string) => void;
  onPreviewQrPage: (record: RomaneioRecord) => void;
  onOpenPesagem: () => void;
  onBack: () => void;
}

function formatWeight(value: number): string {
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

function getPalletCount(rec: RomaneioRecord): number {
  return rec.isManual
    ? (rec.palletCount ?? rec.pallets.length)
    : rec.pallets.length;
}

export function RelatoriosRomaneiosView({
  romaneios,
  producers,
  varieties,
  tares,
  onUpdateRomaneio,
  onDeleteRomaneio,
  onPreviewQrPage,
  onOpenPesagem,
  onBack,
}: RelatoriosRomaneiosViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<RomaneioRecord | null>(
    null,
  );
  const [labelRecord, setLabelRecord] = useState<RomaneioRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Estado do modal de edição de romaneio finalizado
  const [editingRecord, setEditingRecord] = useState<RomaneioRecord | null>(
    null,
  );
  const [editNumber, setEditNumber] = useState('');
  const [editProducerId, setEditProducerId] = useState('');
  const [editProducerFallbackName, setEditProducerFallbackName] = useState('');
  const [editVarietyId, setEditVarietyId] = useState('');
  const [editVarietyFallbackName, setEditVarietyFallbackName] = useState('');
  const [editHarvestDate, setEditHarvestDate] = useState('');
  const [editBoxCount, setEditBoxCount] = useState('0');
  const [editManualPalletCount, setEditManualPalletCount] = useState('1');
  const [editManualNetWeight, setEditManualNetWeight] = useState('');
  const [editPallets, setEditPallets] = useState<PalletEntry[]>([]);
  const [editTareRules, setEditTareRules] = useState<TareDeductionItem[]>([]);
  const [newPalletWeight, setNewPalletWeight] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const newPalletInputRef = useRef<HTMLInputElement>(null);

  const openEditModal = (rec: RomaneioRecord) => {
    setSelectedRecord(null);
    setConfirmDeleteId(null);
    setStatusMessage(null);
    setEditingRecord(rec);
    setEditNumber(rec.number);

    const matchedProducer = producers.find(
      (p) => p.id === rec.producerId || p.name === rec.producerName,
    );
    setEditProducerId(matchedProducer ? matchedProducer.id : rec.producerId);
    setEditProducerFallbackName(rec.producerName);

    const matchedVariety = varieties.find(
      (v) => v.id === rec.varietyId || v.name === rec.varietyName,
    );
    setEditVarietyId(matchedVariety ? matchedVariety.id : rec.varietyId);
    setEditVarietyFallbackName(rec.varietyName);

    setEditHarvestDate(rec.harvestDate);
    setEditBoxCount(String(rec.totalBoxes));
    setEditManualPalletCount(String(getPalletCount(rec)));
    setEditManualNetWeight(String(rec.totalWeightKg).replace('.', ','));
    setEditPallets(rec.pallets.map((p) => ({ ...p })));
    setEditTareRules((rec.tareBreakdown ?? []).map((t) => ({ ...t })));
    setNewPalletWeight('');
    setEditError(null);
  };

  const closeEditModal = () => {
    setEditingRecord(null);
    setEditError(null);
    setNewPalletWeight('');
  };

  const parsedEditBoxes = /^\d+$/.test(editBoxCount.trim())
    ? Number.parseInt(editBoxCount.trim(), 10)
    : 0;

  const editTareBreakdown: TareDeductionItem[] = editTareRules.map((t) => {
    const quantity =
      t.type === 'por_palete' ? editPallets.length : parsedEditBoxes;
    const totalKg = Math.round(t.unitWeightKg * quantity * 100) / 100;
    return {
      ...t,
      quantity,
      totalKg,
    };
  });

  const editPalletTareKg =
    Math.round(
      editTareBreakdown
        .filter((t) => t.type === 'por_palete')
        .reduce((sum, t) => sum + t.totalKg, 0) * 100,
    ) / 100;

  const editBoxTareKg =
    Math.round(
      editTareBreakdown
        .filter((t) => t.type === 'por_caixa')
        .reduce((sum, t) => sum + t.totalKg, 0) * 100,
    ) / 100;

  const editTotalTareKg =
    Math.round((editPalletTareKg + editBoxTareKg) * 100) / 100;

  const editGrossWeightKg =
    Math.round(editPallets.reduce((sum, p) => sum + p.weightKg, 0) * 100) / 100;

  const editNetWeightKg =
    Math.round((editGrossWeightKg - editTotalTareKg) * 100) / 100;

  const handleAddEditPallet = () => {
    const raw = newPalletWeight.trim();
    const isValidDecimal = /^\d+([.,]\d+)?$/.test(raw);
    const parsedWeight = isValidDecimal
      ? Number.parseFloat(raw.replace(',', '.'))
      : Number.NaN;

    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setEditError('Digite um peso válido para adicionar o palete.');
      newPalletInputRef.current?.focus();
      return;
    }

    const palletWeightKg = Math.round(parsedWeight * 0.95 * 100) / 100;
    const recordedAt = new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const nextEntry: PalletEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      palletNumber: editPallets.length + 1,
      boxCount: 0,
      weightKg: palletWeightKg,
      tareWeightKg: 0,
      tareSummary: '',
      recordedAt,
    };

    setEditPallets((prev) => [...prev, nextEntry]);
    setNewPalletWeight('');
    setEditError(null);
    newPalletInputRef.current?.focus();
  };

  const handleRemoveEditPallet = (palletId: string) => {
    setEditPallets((prev) =>
      prev
        .filter((p) => p.id !== palletId)
        .map((p, idx) => ({ ...p, palletNumber: idx + 1 })),
    );
    setEditError(null);
  };

  const handleSyncActiveTares = () => {
    const active = tares.filter((t) => t.active);
    setEditTareRules(
      active.map((t) => {
        const quantity =
          t.type === 'por_palete' ? editPallets.length : parsedEditBoxes;
        return {
          id: t.id,
          name: t.name,
          type: t.type,
          unitWeightKg: t.weightKg,
          quantity,
          totalKg: Math.round(t.weightKg * quantity * 100) / 100,
        };
      }),
    );
    setEditError(null);
  };

  const handleSaveEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingRecord) return;

    if (!editNumber.trim()) {
      setEditError('Informe o nº do romaneio.');
      return;
    }

    const chosenProducer = producers.find((p) => p.id === editProducerId);
    const resolvedProducerName =
      chosenProducer?.name ||
      (editProducerId === editingRecord.producerId
        ? editProducerFallbackName
        : '');
    if (!resolvedProducerName) {
      setEditError('Selecione o nome do produtor.');
      return;
    }

    const chosenVariety = varieties.find((v) => v.id === editVarietyId);
    const resolvedVarietyName =
      chosenVariety?.name ||
      (editVarietyId === editingRecord.varietyId
        ? editVarietyFallbackName
        : '');
    if (!resolvedVarietyName) {
      setEditError('Selecione a variedade.');
      return;
    }

    if (!editHarvestDate) {
      setEditError('Informe a data da colheita.');
      return;
    }

    if (!/^\d+$/.test(editBoxCount.trim())) {
      setEditError(
        'Informe uma quantidade de caixas válida (digite 0 se não houver).',
      );
      return;
    }

    if (editingRecord.isManual && editingRecord.pallets.length === 0) {
      if (!/^\d+$/.test(editManualPalletCount.trim())) {
        setEditError('Informe uma quantidade de paletes válida.');
        return;
      }
      const nextManualPallets = Number.parseInt(editManualPalletCount.trim(), 10);
      if (nextManualPallets <= 0) {
        setEditError('A quantidade de paletes deve ser maior que zero.');
        return;
      }

      const rawManualWeight = editManualNetWeight.trim();
      const isWeightOk = /^\d+([.,]\d+)?$/.test(rawManualWeight);
      const nextManualWeight = isWeightOk
        ? Math.round(Number.parseFloat(rawManualWeight.replace(',', '.')) * 100) /
          100
        : Number.NaN;
      if (!Number.isFinite(nextManualWeight) || nextManualWeight <= 0) {
        setEditError('Informe um Valor Líquido Final válido maior que zero.');
        return;
      }

      const updatedManualRecord: RomaneioRecord = {
        ...editingRecord,
        number: editNumber.trim(),
        producerId: chosenProducer?.id || editProducerId,
        producerName: resolvedProducerName,
        varietyId: chosenVariety?.id || editVarietyId,
        varietyName: resolvedVarietyName,
        harvestDate: editHarvestDate,
        pallets: [],
        totalBoxes: parsedEditBoxes,
        grossWeightKg: nextManualWeight,
        palletTareKg: 0,
        boxTareKg: 0,
        totalTareKg: 0,
        tareBreakdown: [],
        totalWeightKg: nextManualWeight,
        isManual: true,
        palletCount: nextManualPallets,
      };

      onUpdateRomaneio(updatedManualRecord);
      setStatusMessage(
        `Romaneio manual ${updatedManualRecord.number} atualizado com sucesso.`,
      );
      closeEditModal();
      return;
    }

    if (editPallets.length === 0) {
      setEditError('O romaneio precisa ter ao menos um palete lançado.');
      return;
    }

    if (editNetWeightKg <= 0) {
      setEditError(
        'O valor bruto dos paletes precisa ser maior que o total das taras.',
      );
      return;
    }

    const updatedRecord: RomaneioRecord = {
      ...editingRecord,
      number: editNumber.trim(),
      producerId: chosenProducer?.id || editProducerId,
      producerName: resolvedProducerName,
      varietyId: chosenVariety?.id || editVarietyId,
      varietyName: resolvedVarietyName,
      harvestDate: editHarvestDate,
      pallets: editPallets,
      totalBoxes: parsedEditBoxes,
      grossWeightKg: editGrossWeightKg,
      palletTareKg: editPalletTareKg,
      boxTareKg: editBoxTareKg,
      totalTareKg: editTotalTareKg,
      tareBreakdown: editTareBreakdown,
      totalWeightKg: editNetWeightKg,
    };

    onUpdateRomaneio(updatedRecord);
    setStatusMessage(
      `Romaneio ${updatedRecord.number} atualizado com sucesso. Os dados e o PDF já foram atualizados.`,
    );
    closeEditModal();
  };

  const filtered = romaneios.filter((rec) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      rec.number.toLowerCase().includes(q) ||
      rec.producerName.toLowerCase().includes(q) ||
      rec.varietyName.toLowerCase().includes(q) ||
      rec.operator.toLowerCase().includes(q)
    );
  });

  const totalPallets = filtered.reduce((sum, r) => sum + getPalletCount(r), 0);
  const totalGrossKg =
    Math.round(filtered.reduce((sum, r) => sum + r.grossWeightKg, 0) * 100) /
    100;
  const totalNetKg =
    Math.round(filtered.reduce((sum, r) => sum + r.totalWeightKg, 0) * 100) /
    100;

  const handleDownloadSingle = async (record: RomaneioRecord) => {
    setPdfError(null);
    setDownloadingId(record.id);
    try {
      await downloadRomaneioPdf(record);
    } catch {
      setPdfError(
        `Não foi possível gerar o PDF do romaneio ${record.number}. Tente novamente.`,
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadAll = async () => {
    if (filtered.length === 0) return;
    setPdfError(null);
    setDownloadingId('all');
    try {
      await downloadAllRomaneiosPdf(filtered);
    } catch {
      setPdfError(
        'Não foi possível gerar o relatório consolidado em PDF. Tente novamente.',
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#0090DA]/10 text-[#0090DA] flex items-center justify-center shrink-0">
            <FileBarChart2 className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0090DA]">
              Módulo 1 · Recebimento da fruta
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
              Relatórios de romaneios
            </h1>
            <p className="text-sm text-[#4A6154]">
              Consulte todos os romaneios finalizados na pesagem e baixe cada
              comprovante ou o consolidado em PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={downloadingId === 'all'}
              className="inline-flex items-center gap-2 rounded-xl bg-[#005221] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00421C] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5 text-[#F47900]" />
              <span>
                {downloadingId === 'all' ? 'Gerando PDF...' : 'Baixar PDF geral'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar às opções</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#005221]/25 bg-[#005221]/5 px-4 py-3 text-sm text-[#00421C]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#005221]" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Fechar aviso"
            className="text-[#00421C] hover:text-[#112218] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {pdfError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#E61910]/25 bg-[#E61910]/5 px-4 py-3 text-sm text-[#B8140C]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#E61910]" />
            <span>{pdfError}</span>
          </div>
          <button
            type="button"
            onClick={() => setPdfError(null)}
            aria-label="Fechar aviso"
            className="text-[#B8140C] hover:text-[#8E0E08] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Resumo Numérico */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5 space-y-1">
          <p className="text-xs text-[#5C7366]">Romaneios finalizados</p>
          <p className="text-2xl font-mono tabular-nums font-bold text-[#00421C]">
            {filtered.length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5 space-y-1">
          <p className="text-xs text-[#5C7366]">Total de paletes</p>
          <p className="text-2xl font-mono tabular-nums font-bold text-[#112218]">
            {totalPallets}
          </p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5 space-y-1">
          <p className="text-xs text-[#5C7366]">Valor Bruto acumulado</p>
          <p className="text-2xl font-mono tabular-nums font-bold text-[#112218]">
            {formatWeight(totalGrossKg)} kg
          </p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5 space-y-1">
          <p className="text-xs text-[#5C7366]">Valor Líquido acumulado</p>
          <p className="text-2xl font-mono tabular-nums font-bold text-[#005221]">
            {formatWeight(totalNetKg)} kg
          </p>
        </div>
      </div>

      {/* Lista de Romaneios Finalizados */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#EEF2EF] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold text-[#00421C]">
              Romaneios encerrados
            </h2>
            <p className="text-xs text-[#5C7366]">
              Clique em PDF para baixar o relatório individual completo.
            </p>
          </div>

          {romaneios.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C7366]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nº, produtor ou variedade..."
                className="w-full min-h-[38px] rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] pl-8 pr-3 text-xs text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:bg-white focus:outline-none"
              />
            </div>
          )}
        </div>

        {romaneios.length === 0 ? (
          <div className="px-6 py-16 text-center space-y-4">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#112218]">
                Nenhum romaneio finalizado ainda
              </p>
              <p className="text-xs text-[#5C7366] max-w-md mx-auto leading-relaxed">
                Assim que você concluir a pesagem de um romaneio e clicar em{' '}
                <strong className="font-semibold text-[#112218]">
                  Encerrar pesagem
                </strong>
                , ele ficará disponível aqui para consulta e download em PDF.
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
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-[#5C7366]">
            Nenhum romaneio encontrado para "{searchQuery}".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEF2EF] bg-[#F6F8F7] text-xs font-medium text-[#5C7366]">
                  <th className="py-3 px-6">Romaneio</th>
                  <th className="py-3 px-4">Produtor</th>
                  <th className="py-3 px-4">Variedade</th>
                  <th className="py-3 px-4">Colheita</th>
                  <th className="py-3 px-4 text-right">Paletes / Cx</th>
                  <th className="py-3 px-4 text-right">Bruto</th>
                  <th className="py-3 px-4 text-right">Taras</th>
                  <th className="py-3 px-4 text-right">Líquido</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EF] text-sm">
                {filtered.map((rec) => (
                  <tr
                    key={rec.id}
                    className="hover:bg-[#F6F8F7]/70 transition-colors"
                  >
                    <td className="py-3 px-6">
                      <span className="block font-mono font-bold text-[#00421C]">
                        {rec.number}
                      </span>
                      <span className="block text-[11px] font-mono tabular-nums text-[#7A8F82]">
                        {rec.isManual ? `Manual · ${rec.createdAt}` : rec.createdAt}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#112218]">
                      {rec.producerName}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4A6154]">
                      {rec.varietyName}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#5C7366]">
                      {formatDatePtBr(rec.harvestDate)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#4A6154]">
                      {getPalletCount(rec)} pal · {rec.totalBoxes} cx
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-medium text-[#112218]">
                      {formatWeight(rec.grossWeightKg)} kg
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#B8140C]">
                      {rec.totalTareKg > 0
                        ? `- ${formatWeight(rec.totalTareKg)} kg`
                        : '0,0 kg'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#005221]">
                      {formatWeight(rec.totalWeightKg)} kg
                    </td>
                    <td className="py-3 px-6 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(rec)}
                          aria-label={`Visualizar ${rec.number}`}
                          title="Visualizar detalhes"
                          className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-[#DCE5DF] bg-white text-[#4A6154] hover:bg-[#F6F8F7] hover:text-[#112218] transition-colors cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(rec)}
                          aria-label={`Editar ${rec.number}`}
                          title="Editar romaneio"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#00421C] hover:bg-[#F6F8F7] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-[#0090DA]" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setLabelRecord(rec)}
                          aria-label={`Etiqueta ${rec.number}`}
                          title="Imprimir etiqueta 10x15 cm"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#00421C] hover:bg-[#F6F8F7] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5 text-[#005221]" />
                          <span>Etiqueta</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadSingle(rec)}
                          disabled={downloadingId === rec.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#005221] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#00421C] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                        >
                          <FileDown className="h-3.5 w-3.5 text-[#F47900]" />
                          <span>
                            {downloadingId === rec.id ? '...' : 'PDF'}
                          </span>
                        </button>

                        {confirmDeleteId === rec.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteRomaneio(rec.id);
                                setConfirmDeleteId(null);
                                if (selectedRecord?.id === rec.id) {
                                  setSelectedRecord(null);
                                }
                              }}
                              className="rounded-lg bg-[#E61910] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#C9140C] whitespace-nowrap cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-[#DCE5DF] bg-white px-2 py-1 text-[11px] font-medium text-[#4A6154] hover:bg-[#F6F8F7] whitespace-nowrap cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            aria-label={`Excluir ${rec.number}`}
                            className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-[#5C7366] hover:bg-[#E61910]/10 hover:text-[#E61910] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalhes do Romaneio */}
      {selectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="romaneio-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-[#DCE5DF] shadow-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#EEF2EF] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#0090DA]">
                  Detalhamento do romaneio
                </p>
                <h2
                  id="romaneio-detail-title"
                  className="text-lg font-bold text-[#00421C] font-mono"
                >
                  {selectedRecord.number}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedRecord)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#F6F8F7] whitespace-nowrap cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5 text-[#0090DA]" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const rec = selectedRecord;
                    setSelectedRecord(null);
                    setLabelRecord(rec);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#F6F8F7] whitespace-nowrap cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-[#005221]" />
                  <span>Etiqueta</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSingle(selectedRecord)}
                  disabled={downloadingId === selectedRecord.id}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#005221] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00421C] whitespace-nowrap cursor-pointer"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#F47900]" />
                  <span>Baixar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  aria-label="Fechar detalhes"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5DF] text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 text-xs">
                <div>
                  <span className="block text-[#5C7366]">Produtor</span>
                  <span className="font-semibold text-[#112218]">
                    {selectedRecord.producerName}
                  </span>
                </div>
                <div>
                  <span className="block text-[#5C7366]">Variedade</span>
                  <span className="font-semibold text-[#112218]">
                    {selectedRecord.varietyName}
                  </span>
                </div>
                <div>
                  <span className="block text-[#5C7366]">Data da colheita</span>
                  <span className="font-mono tabular-nums font-semibold text-[#112218]">
                    {formatDatePtBr(selectedRecord.harvestDate)}
                  </span>
                </div>
                <div>
                  <span className="block text-[#5C7366]">
                    Quantidade de caixas
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#112218]">
                    {selectedRecord.totalBoxes} cx
                  </span>
                </div>
                <div>
                  <span className="block text-[#5C7366]">Operador</span>
                  <span className="font-semibold text-[#112218]">
                    {selectedRecord.operator}
                  </span>
                </div>
                <div>
                  <span className="block text-[#5C7366]">Encerrado em</span>
                  <span className="font-mono tabular-nums font-semibold text-[#112218]">
                    {selectedRecord.createdAt}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#00421C] mb-2">
                  {selectedRecord.isManual && selectedRecord.pallets.length === 0
                    ? `Lançamento Manual (${getPalletCount(selectedRecord)} paletes)`
                    : `Paletes lançados (${selectedRecord.pallets.length})`}
                </h3>
                {selectedRecord.isManual &&
                selectedRecord.pallets.length === 0 ? (
                  <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 text-xs text-[#4A6154] leading-relaxed">
                    Romaneio registrado por{' '}
                    <strong className="font-semibold text-[#112218]">
                      pesagem manual
                    </strong>{' '}
                    com{' '}
                    <strong className="font-mono text-[#112218]">
                      {getPalletCount(selectedRecord)} paletes
                    </strong>{' '}
                    e{' '}
                    <strong className="font-mono text-[#112218]">
                      {selectedRecord.totalBoxes} caixas
                    </strong>
                    , com valor líquido integral informado diretamente sem
                    desconto de taras.
                  </div>
                ) : (() => {
                  const palletTares = (
                    selectedRecord.tareBreakdown ?? []
                  ).filter((t) => t.type === 'por_palete');
                  const fallbackPerPallet =
                    palletTares.length === 0 &&
                    selectedRecord.palletTareKg > 0 &&
                    selectedRecord.pallets.length > 0
                      ? Math.round(
                          (selectedRecord.palletTareKg /
                            selectedRecord.pallets.length) *
                            100,
                        ) / 100
                      : 0;
                  const perPalletDeductions =
                    palletTares.length > 0
                      ? palletTares.map((t) => ({
                          id: t.id,
                          name: t.name,
                          unitWeightKg: t.unitWeightKg,
                        }))
                      : fallbackPerPallet > 0
                        ? [
                            {
                              id: 'fallback-pallet-tare',
                              name: 'Tara por palete',
                              unitWeightKg: fallbackPerPallet,
                            },
                          ]
                        : [];
                  const perPalletTotal =
                    Math.round(
                      perPalletDeductions.reduce(
                        (s, d) => s + d.unitWeightKg,
                        0,
                      ) * 100,
                    ) / 100;

                  return (
                    <div className="border border-[#DCE5DF] rounded-xl overflow-hidden">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#EEF2EF] bg-[#F6F8F7] text-[#5C7366]">
                            <th className="py-2.5 px-4">Palete</th>
                            <th className="py-2.5 px-3">Horário</th>
                            <th className="py-2.5 px-3 text-right">Bruto</th>
                            <th className="py-2.5 px-3">Desconto no palete</th>
                            <th className="py-2.5 px-4 text-right">Líquido</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF2EF]">
                          {selectedRecord.pallets.map((p) => {
                            const palletNet =
                              Math.round((p.weightKg - perPalletTotal) * 100) /
                              100;
                            return (
                              <tr key={p.id}>
                                <td className="py-2 px-4 font-mono tabular-nums font-medium text-[#00421C]">
                                  Palete #{String(p.palletNumber).padStart(2, '0')}
                                </td>
                                <td className="py-2 px-3 font-mono tabular-nums text-[#5C7366]">
                                  {p.recordedAt}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#112218]">
                                  {formatWeight(p.weightKg)} kg
                                </td>
                                <td className="py-2 px-3 text-[#B8140C]">
                                  {perPalletDeductions.length === 0 ? (
                                    <span className="text-[#7A8F82]">
                                      Sem tara de palete
                                    </span>
                                  ) : (
                                    <div className="space-y-0.5 font-mono tabular-nums">
                                      {perPalletDeductions.map((d) => (
                                        <div key={d.id}>
                                          {d.name}: -{' '}
                                          {formatWeight(d.unitWeightKg)} kg
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-[#005221]">
                                  {formatWeight(palletNet)} kg
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>

              <div className="border border-[#DCE5DF] rounded-xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#4A6154]">Valor Bruto lançado</span>
                  <span className="font-mono tabular-nums font-bold text-[#112218]">
                    {formatWeight(selectedRecord.grossWeightKg)} kg
                  </span>
                </div>

                {(selectedRecord.tareBreakdown ?? []).map((tare) => (
                  <div
                    key={tare.id}
                    className="flex items-center justify-between text-[#5C7366]"
                  >
                    <span>
                      {tare.name}
                      {tare.type === 'por_caixa'
                        ? ' — desconto no final'
                        : ''}{' '}
                      ({tare.quantity}{' '}
                      {tare.type === 'por_palete' ? 'pal.' : 'cx'} ×{' '}
                      {formatWeight(tare.unitWeightKg)} kg)
                    </span>
                    <span className="font-mono tabular-nums">
                      {tare.totalKg > 0
                        ? `- ${formatWeight(tare.totalKg)} kg`
                        : '0,0 kg'}
                    </span>
                  </div>
                ))}

                <div className="flex items-center justify-between text-[#B8140C] font-medium">
                  <span>Total de taras</span>
                  <span className="font-mono tabular-nums">
                    {selectedRecord.totalTareKg > 0
                      ? `- ${formatWeight(selectedRecord.totalTareKg)} kg`
                      : '0,0 kg'}
                  </span>
                </div>

                <div className="pt-2 border-t border-[#EEF2EF] flex items-center justify-between text-sm font-bold text-[#005221]">
                  <span>Valor Líquido Final</span>
                  <span className="font-mono tabular-nums">
                    {formatWeight(selectedRecord.totalWeightKg)} kg
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Edição do Romaneio Finalizado */}
      {editingRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="romaneio-edit-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            noValidate
            className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-[#DCE5DF] shadow-xl overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-[#EEF2EF] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#0090DA]">
                  Editar romaneio finalizado
                </p>
                <h2
                  id="romaneio-edit-title"
                  className="text-lg font-bold text-[#00421C] font-mono"
                >
                  {editingRecord.number}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                aria-label="Fechar edição"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5DF] text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {editError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#E61910]/25 bg-[#E61910]/5 px-4 py-3 text-sm text-[#B8140C]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
                  <span>{editError}</span>
                </div>
              )}

              {/* Dados do romaneio */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-rom-number"
                    className="block text-xs font-medium text-[#112218]"
                  >
                    Nº do romaneio
                  </label>
                  <input
                    id="edit-rom-number"
                    type="text"
                    value={editNumber}
                    onChange={(e) => {
                      setEditNumber(e.target.value);
                      if (editError) setEditError(null);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-rom-date"
                    className="block text-xs font-medium text-[#112218]"
                  >
                    Data da colheita
                  </label>
                  <input
                    id="edit-rom-date"
                    type="date"
                    value={editHarvestDate}
                    onKeyDown={(e) =>
                      applyHiddenDateShortcut(e, (nextDate) => {
                        setEditHarvestDate(nextDate);
                        if (editError) setEditError(null);
                      })
                    }
                    onChange={(e) => {
                      setEditHarvestDate(e.target.value);
                      if (editError) setEditError(null);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3 text-sm font-mono text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-rom-boxes"
                    className="block text-xs font-medium text-[#112218]"
                  >
                    Quantidade de caixas
                  </label>
                  <input
                    id="edit-rom-boxes"
                    type="text"
                    inputMode="numeric"
                    value={editBoxCount}
                    onChange={(e) => {
                      setEditBoxCount(e.target.value);
                      if (editError) setEditError(null);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono tabular-nums font-semibold text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-rom-producer"
                    className="block text-xs font-medium text-[#112218]"
                  >
                    Nome do produtor
                  </label>
                  <ProducerSearchSelect
                    id="edit-rom-producer"
                    producers={producers}
                    value={editProducerId}
                    fallbackName={editProducerFallbackName}
                    minHeightClass="min-h-[42px]"
                    onChange={(selectedId) => {
                      setEditProducerId(selectedId);
                      if (editError) setEditError(null);
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-rom-variety"
                    className="block text-xs font-medium text-[#112218]"
                  >
                    Variedade
                  </label>
                  <select
                    id="edit-rom-variety"
                    value={editVarietyId}
                    onChange={(e) => {
                      setEditVarietyId(e.target.value);
                      if (editError) setEditError(null);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3 text-sm text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                  >
                    {editVarietyId &&
                      !varieties.some((v) => v.id === editVarietyId) && (
                        <option value={editVarietyId}>
                          {editVarietyFallbackName}
                        </option>
                      )}
                    {varieties.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.code ? `${v.name} (${v.code})` : v.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editingRecord.isManual && editingRecord.pallets.length === 0 ? (
                <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-xs font-semibold text-[#00421C]">
                      Dados da pesagem manual (Sem desconto de taras)
                    </h3>
                    <p className="text-[11px] text-[#5C7366]">
                      Altere a quantidade de paletes ou o Valor Líquido Final
                      integral informado.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="edit-manual-pallets"
                        className="block text-xs font-medium text-[#112218]"
                      >
                        Quantidade de paletes
                      </label>
                      <input
                        id="edit-manual-pallets"
                        type="text"
                        inputMode="numeric"
                        value={editManualPalletCount}
                        onChange={(e) => {
                          setEditManualPalletCount(e.target.value);
                          if (editError) setEditError(null);
                        }}
                        className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono tabular-nums font-semibold text-[#112218] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="edit-manual-net-weight"
                        className="block text-xs font-medium text-[#112218]"
                      >
                        Valor Líquido Final (kg)
                      </label>
                      <input
                        id="edit-manual-net-weight"
                        type="text"
                        inputMode="decimal"
                        value={editManualNetWeight}
                        onChange={(e) => {
                          setEditManualNetWeight(e.target.value);
                          if (editError) setEditError(null);
                        }}
                        className="w-full min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono tabular-nums font-bold text-[#005221] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Adicionar palete esquecido */}
                  <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-semibold text-[#00421C]">
                          Adicionar palete esquecido
                        </h3>
                        <p className="text-[11px] text-[#5C7366]">
                          Digite o peso da balança e pressione Enter ou clique em
                          Adicionar.
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#005221]">
                        Palete #{String(editPallets.length + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        ref={newPalletInputRef}
                        type="text"
                        inputMode="decimal"
                        value={newPalletWeight}
                        onChange={(e) => {
                          setNewPalletWeight(e.target.value);
                          if (editError) setEditError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddEditPallet();
                          }
                        }}
                        placeholder="Peso do palete em kg (ex.: 850)"
                        className="flex-1 min-h-[42px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono tabular-nums font-semibold text-[#112218] placeholder:text-[#9AAEA3] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                      />
                      <button
                        type="button"
                        onClick={handleAddEditPallet}
                        className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#005221] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00421C] whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="h-4 w-4 text-[#F47900]" />
                        <span>Adicionar palete</span>
                      </button>
                    </div>
                  </div>

                  {/* Lista dos paletes do romaneio */}
                  <div>
                    <h3 className="text-xs font-semibold text-[#00421C] mb-2">
                      Paletes no romaneio ({editPallets.length})
                    </h3>
                    {editPallets.length === 0 ? (
                      <div className="rounded-xl border border-[#DCE5DF] px-4 py-6 text-center text-xs text-[#5C7366]">
                        Nenhum palete restante. Adicione ao menos um palete acima.
                      </div>
                    ) : (
                      <div className="border border-[#DCE5DF] rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#EEF2EF] bg-[#F6F8F7] text-[#5C7366]">
                              <th className="py-2.5 px-4">Palete</th>
                              <th className="py-2.5 px-4">Horário</th>
                              <th className="py-2.5 px-4 text-right">Bruto</th>
                              <th className="py-2.5 px-4 text-right">Remover</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF2EF]">
                            {editPallets.map((p) => (
                              <tr key={p.id}>
                                <td className="py-2 px-4 font-mono tabular-nums font-medium text-[#00421C]">
                                  Palete #{String(p.palletNumber).padStart(2, '0')}
                                </td>
                                <td className="py-2 px-4 font-mono tabular-nums text-[#5C7366]">
                                  {p.recordedAt}
                                </td>
                                <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-[#112218]">
                                  {formatWeight(p.weightKg)} kg
                                </td>
                                <td className="py-2 px-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveEditPallet(p.id)}
                                    aria-label={`Remover Palete ${p.palletNumber}`}
                                    className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-[#5C7366] hover:bg-[#E61910]/10 hover:text-[#E61910] cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Prévia recalculada de taras e totais */}
                  <div className="border border-[#DCE5DF] rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#EEF2EF]">
                      <span className="font-semibold text-[#00421C]">
                        Resumo recalculado
                      </span>
                      <button
                        type="button"
                        onClick={handleSyncActiveTares}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0090DA] hover:text-[#006FA8] hover:underline cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Aplicar taras ativas atuais</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#4A6154]">Valor Bruto lançado</span>
                      <span className="font-mono tabular-nums font-bold text-[#112218]">
                        {formatWeight(editGrossWeightKg)} kg
                      </span>
                    </div>

                    {editTareBreakdown.map((tare) => (
                      <div
                        key={tare.id}
                        className="flex items-center justify-between text-[#5C7366]"
                      >
                        <span>
                          {tare.name}
                          {tare.type === 'por_caixa'
                            ? ' — desconto no final'
                            : ''}{' '}
                          ({tare.quantity}{' '}
                          {tare.type === 'por_palete' ? 'pal.' : 'cx'} ×{' '}
                          {formatWeight(tare.unitWeightKg)} kg)
                        </span>
                        <span className="font-mono tabular-nums">
                          {tare.totalKg > 0
                            ? `- ${formatWeight(tare.totalKg)} kg`
                            : '0,0 kg'}
                        </span>
                      </div>
                    ))}

                    <div className="flex items-center justify-between text-[#B8140C] font-medium">
                      <span>Total de taras</span>
                      <span className="font-mono tabular-nums">
                        {editTotalTareKg > 0
                          ? `- ${formatWeight(editTotalTareKg)} kg`
                          : '0,0 kg'}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-[#EEF2EF] flex items-center justify-between text-sm font-bold text-[#005221]">
                      <span>Valor Líquido Final</span>
                      <span className="font-mono tabular-nums">
                        {formatWeight(editNetWeightKg)} kg
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#EEF2EF] bg-[#F6F8F7] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <button
                type="button"
                onClick={closeEditModal}
                className="min-h-[42px] rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] px-5 py-2 text-xs font-semibold text-white hover:bg-[#00421C] cursor-pointer"
              >
                <Save className="h-4 w-4 text-[#F47900]" />
                <span>Salvar alterações</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {labelRecord && (
        <EtiquetaLabelModal
          record={labelRecord}
          onClose={() => setLabelRecord(null)}
          onPreviewQrPage={onPreviewQrPage}
          onDownloadLabelPdf={downloadRomaneioLabelPdf}
        />
      )}
    </section>
  );
}
