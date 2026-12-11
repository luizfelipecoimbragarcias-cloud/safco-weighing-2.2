import { jsPDF } from 'jspdf';
import { RomaneioRecord } from '../types/romaneio';

interface LoadedImage {
  dataUrl: string;
  width: number;
  height: number;
}

function loadImageAsPngDataUrl(src: string): Promise<LoadedImage | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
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

function getPalletCount(record: RomaneioRecord): number {
  return record.isManual
    ? (record.palletCount ?? record.pallets.length)
    : record.pallets.length;
}

function drawBrandStripe(doc: jsPDF, x: number, y: number, width: number) {
  const h = 1.4;
  doc.setFillColor(0, 82, 33); // Verde SAFCO
  doc.rect(x, y, width * 0.4, h, 'F');
  doc.setFillColor(0, 144, 218); // Azul Oceano
  doc.rect(x + width * 0.4, y, width * 0.2, h, 'F');
  doc.setFillColor(244, 121, 0); // Laranja Papaya
  doc.rect(x + width * 0.6, y, width * 0.2, h, 'F');
  doc.setFillColor(230, 25, 16); // Vermelho Papaya
  doc.rect(x + width * 0.8, y, width * 0.2, h, 'F');
}

async function drawPdfHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
): Promise<number> {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;

  const [safcoLogo, papayaLogo] = await Promise.all([
    loadImageAsPngDataUrl('/assets/aistudio/d_5a1f5056.PNG'),
    loadImageAsPngDataUrl('/assets/aistudio/a_0cee8504.PNG'),
  ]);

  let cursorY = 8;

  if (safcoLogo) {
    const logoH = 10.5;
    const logoW = (safcoLogo.width / safcoLogo.height) * logoH;
    doc.addImage(safcoLogo.dataUrl, 'PNG', margin, cursorY, logoW, logoH);
  }

  if (papayaLogo) {
    const logoH = 10.5;
    const logoW = (papayaLogo.width / papayaLogo.height) * logoH;
    doc.addImage(
      papayaLogo.dataUrl,
      'PNG',
      pageWidth - margin - logoW,
      cursorY,
      logoW,
      logoH,
    );
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(0, 66, 28);
  doc.text('SAFCO WEIGHING', pageWidth / 2, cursorY + 4.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(74, 97, 84);
  doc.text(title, pageWidth / 2, cursorY + 9, { align: 'center' });

  cursorY += 12;
  drawBrandStripe(doc, margin, cursorY, contentWidth);
  cursorY += 4;

  doc.setFontSize(7.5);
  doc.setTextColor(92, 115, 102);
  doc.text(subtitle, margin, cursorY);

  return cursorY + 3.2;
}

function addFooters(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;

  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(220, 229, 223);
    doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(92, 115, 102);
    doc.text(
      'SAFCO WEIGHING · South American Fruit Company · Mais Papaya',
      margin,
      pageHeight - 6,
    );
    doc.text(
      `Página ${i} de ${pageCount}`,
      pageWidth - margin,
      pageHeight - 6,
      { align: 'right' },
    );
  }
}

export async function downloadRomaneioPdf(record: RomaneioRecord): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;
  const footerLimitY = pageHeight - 12;

  let y = await drawPdfHeader(
    doc,
    record.isManual
      ? 'Relatório de Pesagem Manual de Romaneio'
      : 'Relatório de Pesagem de Romaneio',
    `Emitido em ${new Date().toLocaleString('pt-BR')}`,
  );

  // Bloco compacto de dados do romaneio
  const infoHeight = 20.5;
  doc.setFillColor(246, 248, 247);
  doc.setDrawColor(220, 229, 223);
  doc.roundedRect(margin, y, contentWidth, infoHeight, 2, 2, 'FD');

  const col1X = margin + 3.5;
  const col2X = margin + contentWidth * 0.36;
  const col3X = margin + contentWidth * 0.69;

  const drawField = (label: string, value: string, x: number, fy: number) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(92, 115, 102);
    doc.text(label, x, fy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(17, 34, 24);
    doc.text(value, x, fy + 3.8);
  };

  drawField('Nº do Romaneio', record.number || '—', col1X, y + 4.3);
  drawField(
    'Produtor',
    (record.producerName || '—').slice(0, 32),
    col2X,
    y + 4.3,
  );
  drawField(
    'Variedade',
    (record.varietyName || '—').slice(0, 26),
    col3X,
    y + 4.3,
  );

  drawField(
    'Data da Colheita',
    formatDatePtBr(record.harvestDate),
    col1X,
    y + 13.5,
  );
  drawField(
    'Quantidade de Caixas',
    `${record.totalBoxes} cx`,
    col2X,
    y + 13.5,
  );
  drawField(
    'Operador / Encerramento',
    `${record.operator} · ${record.createdAt}`.slice(0, 34),
    col3X,
    y + 13.5,
  );

  y += infoHeight + 4.5;

  const manualPalletCount = getPalletCount(record);
  if (record.isManual && record.pallets.length === 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 66, 28);
    doc.text('Lançamento Manual (Sem desconto de taras)', margin, y);
    y += 3.5;

    doc.setFillColor(246, 248, 247);
    doc.setDrawColor(220, 229, 223);
    doc.roundedRect(margin, y, contentWidth, 34, 2, 2, 'FD');

    let my = y + 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(74, 97, 84);
    doc.text('Quantidade de Paletes', margin + 4, my);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 34, 24);
    doc.text(`${manualPalletCount} paletes`, pageWidth - margin - 4, my, {
      align: 'right',
    });

    my += 6.5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(74, 97, 84);
    doc.text('Quantidade de Caixas', margin + 4, my);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 34, 24);
    doc.text(`${record.totalBoxes} cx`, pageWidth - margin - 4, my, {
      align: 'right',
    });

    my += 6.5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(74, 97, 84);
    doc.text('Descontos / Taras aplicadas', margin + 4, my);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(92, 115, 102);
    doc.text('0,0 kg (Pesagem manual sem descontos)', pageWidth - margin - 4, my, {
      align: 'right',
    });

    my += 4;
    doc.setDrawColor(206, 218, 211);
    doc.line(margin + 4, my, pageWidth - margin - 4, my);
    my += 6;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(0, 82, 33);
    doc.text('Valor Líquido Final', margin + 4, my);
    doc.setFontSize(12);
    doc.text(
      `${formatWeight(record.totalWeightKg)} kg`,
      pageWidth - margin - 4,
      my,
      { align: 'right' },
    );

    addFooters(doc);

    const safeNumber = (record.number || 'romaneio').replace(
      /[^a-zA-Z0-9_-]/g,
      '_',
    );
    doc.save(`romaneio-${safeNumber}.pdf`);
    return;
  }

  // Separar taras por palete (exibidas em cada palete) e taras por caixa (somente no final)
  const breakdown = record.tareBreakdown ?? [];
  const palletTares = breakdown.filter((t) => t.type === 'por_palete');
  const boxTares = breakdown.filter((t) => t.type === 'por_caixa');

  const fallbackPerPallet =
    palletTares.length === 0 &&
    record.palletTareKg > 0 &&
    record.pallets.length > 0
      ? Math.round((record.palletTareKg / record.pallets.length) * 100) / 100
      : 0;

  const perPalletDeductions =
    palletTares.length > 0
      ? palletTares.map((t) => ({
          name: t.name,
          unitWeightKg: t.unitWeightKg,
        }))
      : fallbackPerPallet > 0
        ? [{ name: 'Tara por palete', unitWeightKg: fallbackPerPallet }]
        : [];

  const perPalletDeductionTotalKg =
    Math.round(
      perPalletDeductions.reduce((sum, item) => sum + item.unitWeightKg, 0) *
        100,
    ) / 100;

  const totalPalletTareKg =
    palletTares.length > 0
      ? Math.round(
          palletTares.reduce((sum, item) => sum + item.totalKg, 0) * 100,
        ) / 100
      : record.palletTareKg;

  const totalBoxTareKg =
    boxTares.length > 0
      ? Math.round(
          boxTares.reduce((sum, item) => sum + item.totalKg, 0) * 100,
        ) / 100
      : record.boxTareKg;

  const subtotalAfterPalletTareKg =
    Math.round((record.grossWeightKg - totalPalletTareKg) * 100) / 100;

  // Pré-calcular altura do resumo final para garantir tudo em 1 única página
  const boxLinesCount = boxTares.length > 0 ? boxTares.length : 1;
  const palletLinesCount =
    palletTares.length > 0 ? palletTares.length : totalPalletTareKg > 0 ? 1 : 0;
  const summaryStep = 4.5;
  const summaryHeight =
    23 + (palletLinesCount + boxLinesCount) * summaryStep;

  const subtotalBarHeight = 6.2;
  const gapAfterSubtotal = 3.5;

  // Título da tabela de paletes
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 66, 28);
  doc.text(
    `Paletes Pesados (${record.pallets.length} ${
      record.pallets.length === 1 ? 'palete' : 'paletes'
    })`,
    margin,
    y,
  );
  y += 2.8;

  const colPaleteX = margin + 2.5;
  const colHoraX = margin + 24;
  const colBrutoRightX = margin + 62;
  const colDescX = margin + 66.5;
  const colDescMaxWidth = contentWidth - 96;
  const colLiquidoRightX = pageWidth - margin - 2.5;

  const tableHeaderH = 6.5;
  doc.setFillColor(0, 66, 28);
  doc.rect(margin, y, contentWidth, tableHeaderH, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(255, 255, 255);
  doc.text('Palete', colPaleteX, y + 4.4);
  doc.text('Horário', colHoraX, y + 4.4);
  doc.text('Bruto (kg)', colBrutoRightX, y + 4.4, { align: 'right' });
  doc.text('Desconto no Palete (Taras)', colDescX, y + 4.4);
  doc.text('Líquido (kg)', colLiquidoRightX, y + 4.4, { align: 'right' });
  y += tableHeaderH;

  // Calcular altura disponível exata para as linhas de paletes caberem nesta página única
  const availableRowsHeight = Math.max(
    24,
    footerLimitY - summaryHeight - gapAfterSubtotal - subtotalBarHeight - y,
  );
  const palletCount = Math.max(1, record.pallets.length);
  const maxRowHeightAllowed = availableRowsHeight / palletCount;

  const deductionInlineText =
    perPalletDeductions.length > 0
      ? perPalletDeductions
          .map((d) => `${d.name}: -${formatWeight(d.unitWeightKg)} kg`)
          .join(' · ')
      : 'Sem tara por palete';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  const wrappedLines = doc.splitTextToSize(
    deductionInlineText,
    colDescMaxWidth,
  ) as string[];
  const useTwoLines =
    wrappedLines.length > 1 && maxRowHeightAllowed >= 8.2;
  const idealRowHeight = useTwoLines ? 8.6 : 6.0;
  const rowHeight = Math.min(idealRowHeight, maxRowHeightAllowed);
  const rowFontSize =
    rowHeight >= 5.6 ? 7.6 : Math.max(5.8, rowHeight * 1.25);
  const descFontSize =
    rowHeight >= 5.6 ? 7.2 : Math.max(5.5, rowHeight * 1.18);
  const textBaselineOffset = rowHeight * 0.68;

  record.pallets.forEach((pallet, index) => {
    if (index % 2 === 1) {
      doc.setFillColor(246, 248, 247);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    }

    doc.setDrawColor(238, 242, 239);
    doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);

    const textY = useTwoLines ? y + 3.6 : y + textBaselineOffset;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(rowFontSize);
    doc.setTextColor(0, 66, 28);
    doc.text(
      `Palete #${String(pallet.palletNumber).padStart(2, '0')}`,
      colPaleteX,
      textY,
    );

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(74, 97, 84);
    doc.text(pallet.recordedAt || '—', colHoraX, textY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 34, 24);
    doc.text(`${formatWeight(pallet.weightKg)} kg`, colBrutoRightX, textY, {
      align: 'right',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(descFontSize);
    if (perPalletDeductions.length > 0) {
      doc.setTextColor(184, 20, 12);
    } else {
      doc.setTextColor(92, 115, 102);
    }

    if (useTwoLines) {
      wrappedLines.slice(0, 2).forEach((line, lIdx) => {
        doc.text(line, colDescX, y + 3.4 + lIdx * 3.5);
      });
    } else {
      let line = deductionInlineText;
      while (
        line.length > 8 &&
        doc.getTextWidth(line) > colDescMaxWidth
      ) {
        line = `${line.slice(0, -4)}...`;
      }
      doc.text(line, colDescX, textY);
    }

    const palletNetKg =
      Math.round((pallet.weightKg - perPalletDeductionTotalKg) * 100) / 100;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(rowFontSize);
    doc.setTextColor(0, 82, 33);
    doc.text(`${formatWeight(palletNetKg)} kg`, colLiquidoRightX, textY, {
      align: 'right',
    });

    y += rowHeight;
  });

  // Linha de subtotal dos paletes
  doc.setFillColor(235, 242, 238);
  doc.rect(margin, y, contentWidth, subtotalBarHeight, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(0, 66, 28);
  doc.text('SUBTOTAL DOS PALETES', colPaleteX, y + 4.3);
  doc.setTextColor(17, 34, 24);
  doc.text(
    `${formatWeight(record.grossWeightKg)} kg`,
    colBrutoRightX,
    y + 4.3,
    { align: 'right' },
  );
  doc.setTextColor(184, 20, 12);
  doc.text(
    totalPalletTareKg > 0
      ? `- ${formatWeight(totalPalletTareKg)} kg`
      : '0,0 kg',
    colDescX,
    y + 4.3,
  );
  doc.setTextColor(0, 82, 33);
  doc.text(
    `${formatWeight(subtotalAfterPalletTareKg)} kg`,
    colLiquidoRightX,
    y + 4.3,
    { align: 'right' },
  );

  y += subtotalBarHeight + gapAfterSubtotal;

  // Bloco final: Subtotal após taras por palete -> Taras das caixas no final -> Valor Líquido
  doc.setFillColor(246, 248, 247);
  doc.setDrawColor(220, 229, 223);
  doc.roundedRect(margin, y, contentWidth, summaryHeight, 2, 2, 'FD');

  let sy = y + 5.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(0, 66, 28);
  doc.text('Resumo Final e Desconto das Caixas', margin + 4, sy);
  sy += 5.2;

  // Valor Bruto
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(74, 97, 84);
  doc.text('Valor Bruto lançado', margin + 4, sy);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 34, 24);
  doc.text(
    `${formatWeight(record.grossWeightKg)} kg`,
    pageWidth - margin - 4,
    sy,
    { align: 'right' },
  );
  sy += summaryStep;

  // Taras descontadas nos paletes (individuais)
  if (palletTares.length > 0) {
    palletTares.forEach((tare) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(92, 115, 102);
      doc.text(
        `${tare.name} (${tare.quantity} pal. × ${formatWeight(
          tare.unitWeightKg,
        )} kg)`,
        margin + 4,
        sy,
      );
      doc.setTextColor(74, 97, 84);
      doc.text(
        tare.totalKg > 0 ? `- ${formatWeight(tare.totalKg)} kg` : '0,0 kg',
        pageWidth - margin - 4,
        sy,
        { align: 'right' },
      );
      sy += summaryStep;
    });
  } else if (totalPalletTareKg > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(92, 115, 102);
    doc.text('Taras descontadas por palete', margin + 4, sy);
    doc.setTextColor(74, 97, 84);
    doc.text(
      `- ${formatWeight(totalPalletTareKg)} kg`,
      pageWidth - margin - 4,
      sy,
      { align: 'right' },
    );
    sy += summaryStep;
  }

  // Taras das caixas (desconto no final, individuais)
  if (boxTares.length > 0) {
    boxTares.forEach((tare) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(92, 115, 102);
      doc.text(
        `${tare.name} — desconto no final (${tare.quantity} cx × ${formatWeight(
          tare.unitWeightKg,
        )} kg)`,
        margin + 4,
        sy,
      );
      doc.setTextColor(184, 20, 12);
      doc.text(
        tare.totalKg > 0 ? `- ${formatWeight(tare.totalKg)} kg` : '0,0 kg',
        pageWidth - margin - 4,
        sy,
        { align: 'right' },
      );
      sy += summaryStep;
    });
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(92, 115, 102);
    doc.text(
      `Taras das caixas — desconto no final (${record.totalBoxes} cx)`,
      margin + 4,
      sy,
    );
    doc.setTextColor(
      totalBoxTareKg > 0 ? 184 : 74,
      totalBoxTareKg > 0 ? 20 : 97,
      totalBoxTareKg > 0 ? 12 : 84,
    );
    doc.text(
      totalBoxTareKg > 0 ? `- ${formatWeight(totalBoxTareKg)} kg` : '0,0 kg',
      pageWidth - margin - 4,
      sy,
      { align: 'right' },
    );
    sy += summaryStep;
  }

  // Total geral de taras
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(184, 20, 12);
  doc.text('Total de taras (paletes + caixas)', margin + 4, sy);
  doc.text(
    record.totalTareKg > 0
      ? `- ${formatWeight(record.totalTareKg)} kg`
      : '0,0 kg',
    pageWidth - margin - 4,
    sy,
    { align: 'right' },
  );
  sy += 3.2;

  doc.setDrawColor(206, 218, 211);
  doc.line(margin + 4, sy, pageWidth - margin - 4, sy);
  sy += 5.3;

  // Valor Líquido
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(0, 82, 33);
  doc.text('Valor Líquido Final', margin + 4, sy);
  doc.setFontSize(11);
  doc.text(
    `${formatWeight(record.totalWeightKg)} kg`,
    pageWidth - margin - 4,
    sy,
    { align: 'right' },
  );

  addFooters(doc);

  const safeNumber = (record.number || 'romaneio').replace(
    /[^a-zA-Z0-9_-]/g,
    '_',
  );
  doc.save(`romaneio-${safeNumber}.pdf`);
}

export async function downloadAllRomaneiosPdf(
  records: RomaneioRecord[],
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;

  let y = await drawPdfHeader(
    doc,
    'Relatório Consolidado de Romaneios Finalizados',
    `Emitido em ${new Date().toLocaleString('pt-BR')} · ${records.length} ${
      records.length === 1 ? 'romaneio' : 'romaneios'
    }`,
  );

  const drawHeader = (startY: number) => {
    doc.setFillColor(0, 66, 28);
    doc.rect(margin, startY, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(255, 255, 255);
    doc.text('Romaneio', margin + 3, startY + 4.7);
    doc.text('Produtor', margin + 28, startY + 4.7);
    doc.text('Variedade', margin + 84, startY + 4.7);
    doc.text('Colheita', margin + 126, startY + 4.7);
    doc.text('Pal. / Cx', margin + 154, startY + 4.7);
    doc.text('Bruto (kg)', margin + 202, startY + 4.7, { align: 'right' });
    doc.text('Desc. Pal. (kg)', margin + 228, startY + 4.7, { align: 'right' });
    doc.text('Desc. Cx. (kg)', margin + 252, startY + 4.7, { align: 'right' });
    doc.text('Líquido (kg)', pageWidth - margin - 3, startY + 4.7, {
      align: 'right',
    });
    return startY + 7;
  };

  y = drawHeader(y);

  let sumPallets = 0;
  let sumBoxes = 0;
  let sumGross = 0;
  let sumPalletTare = 0;
  let sumBoxTare = 0;
  let sumNet = 0;

  records.forEach((rec, idx) => {
    if (y > pageHeight - 24) {
      doc.addPage();
      y = 14;
      y = drawHeader(y);
    }

    const recPalletCount = getPalletCount(rec);
    sumPallets += recPalletCount;
    sumBoxes += rec.totalBoxes;
    sumGross += rec.grossWeightKg;
    sumPalletTare += rec.palletTareKg;
    sumBoxTare += rec.boxTareKg;
    sumNet += rec.totalWeightKg;

    if (idx % 2 === 1) {
      doc.setFillColor(246, 248, 247);
      doc.rect(margin, y, contentWidth, 6.2, 'F');
    }
    doc.setDrawColor(238, 242, 239);
    doc.line(margin, y + 6.2, pageWidth - margin, y + 6.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(0, 66, 28);
    doc.text((rec.number || '—').slice(0, 12), margin + 3, y + 4.3);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(17, 34, 24);
    doc.text((rec.producerName || '—').slice(0, 28), margin + 28, y + 4.3);
    doc.text((rec.varietyName || '—').slice(0, 22), margin + 84, y + 4.3);
    doc.text(formatDatePtBr(rec.harvestDate), margin + 126, y + 4.3);
    doc.text(
      `${recPalletCount} pal · ${rec.totalBoxes} cx`,
      margin + 154,
      y + 4.3,
    );

    doc.text(formatWeight(rec.grossWeightKg), margin + 202, y + 4.3, {
      align: 'right',
    });
    doc.text(formatWeight(rec.palletTareKg), margin + 228, y + 4.3, {
      align: 'right',
    });
    doc.text(formatWeight(rec.boxTareKg), margin + 252, y + 4.3, {
      align: 'right',
    });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 82, 33);
    doc.text(formatWeight(rec.totalWeightKg), pageWidth - margin - 3, y + 4.3, {
      align: 'right',
    });

    y += 6.2;
  });

  // Linha de totais consolidados
  if (y > pageHeight - 20) {
    doc.addPage();
    y = 14;
  }

  doc.setFillColor(235, 242, 238);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(0, 66, 28);
  doc.text('TOTAIS', margin + 3, y + 5.1);
  doc.text(`${sumPallets} pal · ${sumBoxes} cx`, margin + 154, y + 5.1);
  doc.text(formatWeight(sumGross), margin + 202, y + 5.1, { align: 'right' });
  doc.text(formatWeight(sumPalletTare), margin + 228, y + 5.1, {
    align: 'right',
  });
  doc.text(formatWeight(sumBoxTare), margin + 252, y + 5.1, {
    align: 'right',
  });
  doc.setTextColor(0, 82, 33);
  doc.text(formatWeight(sumNet), pageWidth - margin - 3, y + 5.1, {
    align: 'right',
  });

  addFooters(doc);
  doc.save('relatorio-romaneios-safco.pdf');
}

export async function downloadRomaneioLabelPdf(
  record: RomaneioRecord,
  qrDataUrl: string,
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [100, 150],
  });

  const m = 4;
  const w = 100 - m * 2; // 92mm

  // Moldura externa
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);
  doc.rect(m, m, w, 150 - m * 2);

  let y = m + 4.5;

  // Topo pequeno: Operador + Data
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(0, 0, 0);
  doc.text(`OP.: ${(record.operator || 'Operador').toUpperCase().slice(0, 24)}`, m + 2.5, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.text(`SAFCO · ${record.createdAt}`, 100 - m - 2.5, y, { align: 'right' });

  y += 2;
  doc.setLineWidth(0.4);
  doc.line(m + 2, y, 100 - m - 2, y);
  y += 2.5;

  // Bloco 1: Romaneio
  doc.setLineWidth(0.4);
  doc.roundedRect(m + 2, y, w - 4, 15, 1.5, 1.5, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('ROMANEIO', m + 4.5, y + 8.8);
  doc.setFontSize(20);
  doc.text(record.number || '—', 100 - m - 4.5, y + 10.3, { align: 'right' });
  y += 17.2;

  // Bloco 2: Produtor / Produto
  doc.roundedRect(m + 2, y, w - 4, 21, 1.5, 1.5, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('PRODUTOR / PRODUTO', m + 4.5, y + 4.5);
  doc.setFontSize(15.5);
  const producerLines = doc.splitTextToSize(
    (record.producerName || '—').toUpperCase(),
    w - 9,
  ) as string[];
  producerLines.slice(0, 2).forEach((line, idx) => {
    doc.text(line, m + 4.5, y + 11 + idx * 6.2);
  });
  y += 23.2;

  // Bloco 3: Variedade
  doc.roundedRect(m + 2, y, w - 4, 17, 1.5, 1.5, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('VARIEDADE', m + 4.5, y + 4.5);
  doc.setFontSize(14.5);
  const varietyLines = doc.splitTextToSize(
    (record.varietyName || '—').toUpperCase(),
    w - 9,
  ) as string[];
  varietyLines.slice(0, 2).forEach((line, idx) => {
    doc.text(line, m + 4.5, y + 10.5 + idx * 5.2);
  });
  y += 19.2;

  // Bloco 4: Peso Líquido (invertido alto contraste)
  doc.setFillColor(0, 0, 0);
  doc.roundedRect(m + 2, y, w - 4, 19, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('PESO LÍQUIDO', m + 4.5, y + 11.2);
  doc.setFontSize(22);
  doc.text(`${formatWeight(record.totalWeightKg)} kg`, 100 - m - 4.5, y + 12.6, {
    align: 'right',
  });
  y += 21.5;

  // Linha de resumo de volumes
  const labelPalletCount = getPalletCount(record);
  doc.setTextColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(m + 2, y, 100 - m - 2, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text(`${labelPalletCount} PALETES`, m + 3, y + 4.3);
  doc.text(`${record.totalBoxes} CX`, 50, y + 4.3, { align: 'center' });
  doc.text(`COL.: ${formatDatePtBr(record.harvestDate)}`, 100 - m - 3, y + 4.3, {
    align: 'right',
  });
  doc.line(m + 2, y + 6, 100 - m - 2, y + 6);
  y += 8;

  if (record.isManual) {
    doc.setLineWidth(0.4);
    doc.roundedRect(m + 2, y, w - 4, 7.8, 1.2, 1.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('CAMINHÃO JÁ PESADO NO TRAJETO', 50, y + 3.6, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.text('PESAGEM MANUAL · SEM DESCONTO DE TARAS', 50, y + 6.5, {
      align: 'center',
    });
    y += 9.5;
  }

  // Bloco inferior: QR Code + Totais
  if (qrDataUrl) {
    doc.setLineWidth(0.3);
    doc.rect(m + 2, y, 34, 34);
    doc.addImage(qrDataUrl, 'PNG', m + 3, y + 1, 32, 32);
  }

  const rx = m + 39;
  const rRight = 100 - m - 2.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('DETALHES NO QR CODE', rx, y + 4);
  doc.line(rx, y + 5.5, rRight, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('Bruto:', rx, y + 10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`${formatWeight(record.grossWeightKg)} kg`, rRight, y + 10.5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.text('Taras:', rx, y + 15.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`- ${formatWeight(record.totalTareKg)} kg`, rRight, y + 15.5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.text('Líquido:', rx, y + 20.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`${formatWeight(record.totalWeightKg)} kg`, rRight, y + 20.5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  const hint = doc.splitTextToSize(
    record.isManual
      ? 'Caminhão já pesado no trajeto. Escaneie para ver os dados completos.'
      : 'Escaneie para ver o peso de cada palete e todos os descontos.',
    rRight - rx,
  ) as string[];
  hint.slice(0, 3).forEach((line, idx) => {
    doc.text(line, rx, y + 26 + idx * 3);
  });

  const safeNumber = (record.number || 'romaneio').replace(
    /[^a-zA-Z0-9_-]/g,
    '_',
  );
  doc.save(`etiqueta-10x15-${safeNumber}.pdf`);
}
