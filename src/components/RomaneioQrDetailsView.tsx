import { ArrowLeft, FileDown, PackageCheck } from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { RomaneioRecord } from '../types/romaneio';
import { downloadRomaneioPdf } from '../utils/romaneioPdf';

interface RomaneioQrDetailsViewProps {
  record: RomaneioRecord;
  onBackToApp: () => void;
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

export function RomaneioQrDetailsView({
  record,
  onBackToApp,
}: RomaneioQrDetailsViewProps) {
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const palletCount = record.isManual
    ? (record.palletCount ?? record.pallets.length)
    : record.pallets.length;

  const palletTares = (record.tareBreakdown ?? []).filter(
    (t) => t.type === 'por_palete',
  );
  const boxTares = (record.tareBreakdown ?? []).filter(
    (t) => t.type === 'por_caixa',
  );

  const fallbackPerPallet =
    palletTares.length === 0 &&
    record.palletTareKg > 0 &&
    record.pallets.length > 0
      ? Math.round((record.palletTareKg / record.pallets.length) * 100) / 100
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
      perPalletDeductions.reduce((s, d) => s + d.unitWeightKg, 0) * 100,
    ) / 100;

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadRomaneioPdf(record);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#112218] px-4 py-6 sm:py-10">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Cabeçalho com marcas */}
        <header className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden">
          <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <BrandLogo variant="safco" className="h-9 w-auto" />
              <BrandLogo variant="papaya" className="h-9 w-auto" />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#005221] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00421C] cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5 text-[#F47900]" />
                <span>{downloadingPdf ? 'Gerando...' : 'Baixar PDF'}</span>
              </button>
              <button
                type="button"
                onClick={onBackToApp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Sistema</span>
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full flex">
            <div className="w-2/5 bg-[#005221]" />
            <div className="w-1/5 bg-[#0090DA]" />
            <div className="w-1/5 bg-[#F47900]" />
            <div className="w-1/5 bg-[#E61910]" />
          </div>
        </header>

        {/* Dados Principais */}
        <section className="bg-white border border-[#DCE5DF] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#0090DA]">
                Leitura da etiqueta · Romaneio
              </p>
              <h1 className="text-2xl font-bold font-mono text-[#00421C]">
                {record.number}
              </h1>
            </div>
            <PackageCheck className="h-6 w-6 text-[#005221] shrink-0" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 text-xs">
            <div>
              <span className="block text-[#5C7366]">Produtor</span>
              <span className="font-semibold text-[#112218]">
                {record.producerName}
              </span>
            </div>
            <div>
              <span className="block text-[#5C7366]">Variedade</span>
              <span className="font-semibold text-[#112218]">
                {record.varietyName}
              </span>
            </div>
            <div>
              <span className="block text-[#5C7366]">Data da colheita</span>
              <span className="font-mono tabular-nums font-semibold text-[#112218]">
                {formatDatePtBr(record.harvestDate)}
              </span>
            </div>
            <div>
              <span className="block text-[#5C7366]">Caixas</span>
              <span className="font-mono tabular-nums font-semibold text-[#112218]">
                {record.totalBoxes} cx
              </span>
            </div>
            <div>
              <span className="block text-[#5C7366]">Operador</span>
              <span className="font-semibold text-[#112218]">
                {record.operator}
              </span>
            </div>
            <div>
              <span className="block text-[#5C7366]">Encerrado em</span>
              <span className="font-mono tabular-nums font-semibold text-[#112218]">
                {record.createdAt}
              </span>
            </div>
          </div>
        </section>

        {/* Peso de cada palete e descontos por palete */}
        {record.isManual && record.pallets.length === 0 ? (
          <section className="bg-white border border-[#DCE5DF] rounded-2xl p-5 sm:p-6 space-y-2">
            <h2 className="text-sm font-semibold text-[#00421C]">
              Pesagem Manual de Romaneio
            </h2>
            <p className="text-xs text-[#4A6154] leading-relaxed">
              Romaneio lançado manualmente com{' '}
              <strong className="font-mono text-[#112218]">
                {palletCount} {palletCount === 1 ? 'palete' : 'paletes'}
              </strong>{' '}
              e{' '}
              <strong className="font-mono text-[#112218]">
                {record.totalBoxes} caixas
              </strong>
              , utilizando o Valor Líquido Final integral sem desconto de taras.
            </p>
          </section>
        ) : (
          <section className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEF2EF]">
              <h2 className="text-sm font-semibold text-[#00421C]">
                Peso de cada palete ({palletCount})
              </h2>
            </div>

          <div className="overflow-x-auto">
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
                {record.pallets.map((p) => {
                  const palletNet =
                    Math.round((p.weightKg - perPalletTotal) * 100) / 100;
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4 font-mono tabular-nums font-semibold text-[#00421C]">
                        Palete #{String(p.palletNumber).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#5C7366]">
                        {p.recordedAt || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#112218]">
                        {formatWeight(p.weightKg)} kg
                      </td>
                      <td className="py-2.5 px-3 text-[#B8140C]">
                        {perPalletDeductions.length === 0 ? (
                          <span className="text-[#7A8F82]">Sem tara</span>
                        ) : (
                          <div className="space-y-0.5 font-mono tabular-nums">
                            {perPalletDeductions.map((d) => (
                              <div key={d.id}>
                                {d.name}: - {formatWeight(d.unitWeightKg)} kg
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#005221]">
                        {formatWeight(palletNet)} kg
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </section>
        )}

        {/* Descontos, Peso Bruto e Peso Líquido Final */}
        <section className="bg-white border border-[#DCE5DF] rounded-2xl p-5 sm:p-6 space-y-2.5 text-sm">
          <h2 className="text-sm font-semibold text-[#00421C] pb-1 border-b border-[#EEF2EF]">
            Descontos e totais finais
          </h2>

          <div className="flex items-center justify-between">
            <span className="text-[#4A6154]">Peso Bruto lançado</span>
            <span className="font-mono tabular-nums font-bold text-[#112218]">
              {formatWeight(record.grossWeightKg)} kg
            </span>
          </div>

          {palletTares.map((tare) => (
            <div
              key={tare.id}
              className="flex items-center justify-between text-xs text-[#5C7366]"
            >
              <span>
                {tare.name} ({tare.quantity} pal. ×{' '}
                {formatWeight(tare.unitWeightKg)} kg)
              </span>
              <span className="font-mono tabular-nums">
                {tare.totalKg > 0 ? `- ${formatWeight(tare.totalKg)} kg` : '0,0 kg'}
              </span>
            </div>
          ))}

          {boxTares.map((tare) => (
            <div
              key={tare.id}
              className="flex items-center justify-between text-xs text-[#5C7366]"
            >
              <span>
                {tare.name} — desconto no final ({tare.quantity} cx ×{' '}
                {formatWeight(tare.unitWeightKg)} kg)
              </span>
              <span className="font-mono tabular-nums text-[#B8140C]">
                {tare.totalKg > 0 ? `- ${formatWeight(tare.totalKg)} kg` : '0,0 kg'}
              </span>
            </div>
          ))}

          <div className="flex items-center justify-between text-xs font-semibold text-[#B8140C]">
            <span>Total de descontos (taras)</span>
            <span className="font-mono tabular-nums">
              {record.totalTareKg > 0
                ? `- ${formatWeight(record.totalTareKg)} kg`
                : '0,0 kg'}
            </span>
          </div>

          <div className="pt-3 border-t border-[#EEF2EF] flex items-center justify-between text-lg font-bold text-[#005221]">
            <span>Peso Líquido Final</span>
            <span className="font-mono tabular-nums text-2xl">
              {formatWeight(record.totalWeightKg)} kg
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
