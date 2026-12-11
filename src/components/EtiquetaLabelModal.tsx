import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  ExternalLink,
  FileDown,
  Printer,
  X,
} from 'lucide-react';
import { RomaneioRecord } from '../types/romaneio';
import {
  buildRomaneioQrUrl,
  formatRomaneioQrText,
  getSavedQrBaseUrl,
  resolveEffectiveQrMode,
} from '../utils/romaneioQr';

interface EtiquetaLabelModalProps {
  record: RomaneioRecord;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onPreviewQrPage?: (record: RomaneioRecord) => void;
  onDownloadLabelPdf?: (
    record: RomaneioRecord,
    qrDataUrl: string,
  ) => Promise<void>;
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

interface LabelSheetProps {
  record: RomaneioRecord;
  qrDataUrl: string;
}

function LabelSheet({ record, qrDataUrl }: LabelSheetProps) {
  return (
    <div className="w-[100mm] h-[150mm] bg-white text-black p-[4mm] flex flex-col justify-between border border-black box-border overflow-hidden">
      {/* Topo pequeno: Operador + Marca */}
      <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-black pb-[1.5mm] text-[7.5pt] leading-tight">
        <span className="truncate font-semibold uppercase tracking-tight">
          Op.: {record.operator || 'Operador'}
        </span>
        <span className="font-mono tabular-nums shrink-0 text-[7pt]">
          SAFCO · {record.createdAt}
        </span>
      </div>

      {/* Destaque 1: Número do Romaneio */}
      <div className="border-[1.5px] border-black rounded-[2mm] px-[3mm] py-[1.8mm] flex items-center justify-between gap-2">
        <span className="text-[7.5pt] font-bold uppercase tracking-wider">
          Romaneio
        </span>
        <span className="font-mono font-extrabold text-[22pt] leading-none tracking-tight">
          {record.number}
        </span>
      </div>

      {/* Destaque 2: Nome do Produtor / Produto */}
      <div className="border-[1.5px] border-black rounded-[2mm] px-[3mm] py-[2mm] space-y-[0.8mm]">
        <span className="block text-[7pt] font-bold uppercase tracking-wider">
          Produtor / Produto
        </span>
        <p className="font-display font-extrabold text-[17pt] leading-[1.1] uppercase break-words line-clamp-2">
          {record.producerName}
        </p>
      </div>

      {/* Destaque 3: Variedade */}
      <div className="border-[1.5px] border-black rounded-[2mm] px-[3mm] py-[1.8mm] space-y-[0.8mm]">
        <span className="block text-[7pt] font-bold uppercase tracking-wider">
          Variedade
        </span>
        <p className="font-display font-extrabold text-[16pt] leading-[1.1] uppercase break-words line-clamp-2">
          {record.varietyName}
        </p>
      </div>

      {/* Destaque 4: Peso Líquido */}
      <div className="bg-black text-white rounded-[2mm] px-[3mm] py-[2.5mm] flex items-baseline justify-between gap-2">
        <span className="text-[8pt] font-bold uppercase tracking-wider">
          Peso Líquido
        </span>
        <span className="font-mono tabular-nums font-extrabold text-[23pt] leading-none">
          {formatWeight(record.totalWeightKg)} kg
        </span>
      </div>

      {/* Linha de volume e colheita */}
      <div className="flex items-center justify-between text-[8pt] font-mono tabular-nums font-bold border-y border-black py-[1.3mm] px-[1mm]">
        <span>
          {record.isManual
            ? (record.palletCount ?? record.pallets.length)
            : record.pallets.length}{' '}
          PALETES
        </span>
        <span>{record.totalBoxes} CX</span>
        <span>COL.: {formatDatePtBr(record.harvestDate)}</span>
      </div>

      {record.isManual && (
        <div className="border-[1.5px] border-black rounded-[1.5mm] px-[2.5mm] py-[1.2mm] text-center">
          <p className="font-display font-extrabold text-[9pt] uppercase tracking-wide leading-tight">
            CAMINHÃO JÁ PESADO NO TRAJETO
          </p>
          <p className="text-[6.5pt] font-semibold uppercase tracking-tight">
            Pesagem manual · Sem desconto de taras
          </p>
        </div>
      )}

      {/* Rodapé: QR Code completo + Totais */}
      <div className="flex items-center gap-[3mm] pt-[0.5mm]">
        <div className="w-[34mm] h-[34mm] shrink-0 border border-black p-[1mm] bg-white flex items-center justify-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code do romaneio ${record.number}`}
              className="w-full h-full object-contain"
            />
          ) : (
            <span className="text-[7pt] font-mono">QR...</span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-[1mm] text-[7.5pt] leading-tight">
          <p className="font-bold uppercase text-[7.5pt] border-b border-black pb-[0.8mm]">
            Detalhes no QR Code
          </p>
          <div className="flex justify-between font-mono tabular-nums">
            <span>Bruto:</span>
            <span className="font-bold">
              {formatWeight(record.grossWeightKg)} kg
            </span>
          </div>
          <div className="flex justify-between font-mono tabular-nums">
            <span>Taras:</span>
            <span className="font-bold">
              - {formatWeight(record.totalTareKg)} kg
            </span>
          </div>
          <div className="flex justify-between font-mono tabular-nums">
            <span>Líquido:</span>
            <span className="font-bold">
              {formatWeight(record.totalWeightKg)} kg
            </span>
          </div>
          <p className="text-[6.5pt] leading-[1.2] pt-[0.5mm]">
            {record.isManual
              ? 'Caminhão já pesado no trajeto. Escaneie para ver os dados completos.'
              : 'Escaneie para ver o peso de cada palete e todos os descontos.'}
          </p>
        </div>
      </div>
    </div>
  );
}

export function EtiquetaLabelModal({
  record,
  title = 'Imprimir etiqueta 10×15 cm',
  subtitle = 'Formato vertical 10×15 cm (em pé) pronto para envio direto à impressora padrão do computador.',
  onClose,
  onPreviewQrPage,
  onDownloadLabelPdf,
}: EtiquetaLabelModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  useEffect(() => {
    let active = true;
    const qrMode = resolveEffectiveQrMode();
    const customBaseUrl = getSavedQrBaseUrl();
    const qrContent =
      qrMode === 'text'
        ? formatRomaneioQrText(record)
        : buildRomaneioQrUrl(record, customBaseUrl);

    QRCode.toDataURL(qrContent, {
      width: 360,
      margin: 1,
      errorCorrectionLevel: qrMode === 'text' ? 'L' : 'M',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [record]);

  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove('printing-label');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('printing-label');
    };
  }, []);

  const handleDirectPrint = () => {
    document.body.classList.add('printing-label');
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
        window.setTimeout(() => {
          document.body.classList.remove('printing-label');
        }, 500);
      }, 60);
    });
  };

  const handleDownloadPdf = async () => {
    if (!onDownloadLabelPdf) return;
    setIsDownloadingPdf(true);
    try {
      await onDownloadLabelPdf(record, qrDataUrl);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="label-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      >
        <div className="w-full max-w-3xl max-h-[94vh] flex flex-col rounded-2xl bg-white border border-[#DCE5DF] shadow-xl overflow-hidden">
          {/* Cabeçalho */}
          <div className="px-6 py-4 border-b border-[#EEF2EF] flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#005221]/10 text-[#005221] flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="label-modal-title"
                  className="text-base font-bold text-[#00421C]"
                >
                  {title}
                </h2>
                <p className="text-xs text-[#5C7366]">{subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5DF] text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Prévia da Etiqueta + Ações */}
          <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-start bg-[#F6F8F7]">
            <div className="md:col-span-7 flex justify-center">
              <div className="bg-white p-2 rounded-xl border border-[#DCE5DF] shadow-sm overflow-x-auto max-w-full">
                <div className="origin-top scale-[0.78] sm:scale-[0.86] -mb-[26mm] sm:-mb-[16mm]">
                  <LabelSheet record={record} qrDataUrl={qrDataUrl} />
                </div>
              </div>
            </div>

            <div className="md:col-span-5 space-y-4">
              <div className="bg-white border border-[#DCE5DF] rounded-xl p-4 space-y-2.5 text-xs">
                <h3 className="font-semibold text-[#00421C]">
                  Impressão direta (10×15 cm)
                </h3>
                <p className="text-[#4A6154] leading-relaxed">
                  Ao clicar em{' '}
                  <strong className="text-[#112218]">Imprimir etiqueta</strong>,
                  o layout já vai dimensionado para{' '}
                  <strong className="font-mono text-[#112218]">
                    10 × 15 cm em pé
                  </strong>{' '}
                  na impressora padrão do PC.
                </p>
                <div className="pt-1 text-[11px] text-[#5C7366] space-y-1 border-t border-[#EEF2EF]">
                  <p>• Operador discreto no topo</p>
                  <p>• Destaque: Romaneio, Produtor, Variedade e Peso Líquido</p>
                  <p>• QR Code com cada palete, descontos, bruto e líquido</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleDirectPrint}
                  disabled={!qrDataUrl}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] hover:bg-[#00421C] px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <Printer className="h-4 w-4 text-[#F47900]" />
                  <span>Imprimir etiqueta (10×15 cm)</span>
                </button>

                {onDownloadLabelPdf && (
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={!qrDataUrl || isDownloadingPdf}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F6F8F7] px-4 py-2 text-xs font-semibold text-[#00421C] disabled:opacity-60 cursor-pointer"
                  >
                    <FileDown className="h-4 w-4 text-[#0090DA]" />
                    <span>
                      {isDownloadingPdf
                        ? 'Gerando etiqueta PDF...'
                        : 'Baixar etiqueta em PDF (10×15)'}
                    </span>
                  </button>
                )}

                {onPreviewQrPage && (
                  <button
                    type="button"
                    onClick={() => onPreviewQrPage(record)}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F6F8F7] px-4 py-2 text-xs font-medium text-[#4A6154] cursor-pointer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Simular leitura do QR Code</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[40px] rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#EEF2EF] px-4 py-2 text-xs font-semibold text-[#112218] cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Portal oculto na tela que imprime exatamente 100x150mm em pé */}
      {createPortal(
        <div
          id="safco-label-print-portal"
          className="hidden print:block bg-white"
        >
          <LabelSheet record={record} qrDataUrl={qrDataUrl} />
        </div>,
        document.body,
      )}
    </>
  );
}
