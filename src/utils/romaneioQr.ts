import {
  PalletEntry,
  RomaneioRecord,
  TareDeductionItem,
} from '../types/romaneio';

interface CompactQrPayload {
  v: 1;
  n: string;
  p: string;
  vr: string;
  h: string;
  b: number;
  o: string;
  c: string;
  pl: [number, number, string][];
  tb: [string, 'p' | 'c', number, number, number][];
  g: number;
  pt: number;
  bt: number;
  tt: number;
  tw: number;
  m?: 1;
  pc?: number;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlToBytes(base64Url: string): Uint8Array {
  const padded = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeRomaneioForQr(record: RomaneioRecord): string {
  const payload: CompactQrPayload = {
    v: 1,
    n: record.number,
    p: record.producerName,
    vr: record.varietyName,
    h: record.harvestDate,
    b: record.totalBoxes,
    o: record.operator,
    c: record.createdAt,
    pl: record.pallets.map((p) => [p.palletNumber, p.weightKg, p.recordedAt]),
    tb: (record.tareBreakdown ?? []).map((t) => [
      t.name,
      t.type === 'por_palete' ? 'p' : 'c',
      t.unitWeightKg,
      t.quantity,
      t.totalKg,
    ]),
    g: record.grossWeightKg,
    pt: record.palletTareKg,
    bt: record.boxTareKg,
    tt: record.totalTareKg,
    tw: record.totalWeightKg,
    ...(record.isManual
      ? {
          m: 1 as const,
          pc: record.palletCount ?? record.pallets.length,
        }
      : {}),
  };

  const json = JSON.stringify(payload);
  const encodedBytes = new TextEncoder().encode(json);
  return bytesToBase64Url(encodedBytes);
}

export function decodeRomaneioFromQr(encoded: string): RomaneioRecord | null {
  try {
    const bytes = base64UrlToBytes(encoded.trim());
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<CompactQrPayload>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.pl)) {
      return null;
    }

    const pallets: PalletEntry[] = parsed.pl.map((row, idx) => ({
      id: `qr-pallet-${idx + 1}`,
      palletNumber: typeof row[0] === 'number' ? row[0] : idx + 1,
      boxCount: 0,
      weightKg: typeof row[1] === 'number' ? row[1] : 0,
      tareWeightKg: 0,
      tareSummary: '',
      recordedAt: typeof row[2] === 'string' ? row[2] : '',
    }));

    const tareBreakdown: TareDeductionItem[] = Array.isArray(parsed.tb)
      ? parsed.tb.map((t, idx) => ({
          id: `qr-tare-${idx + 1}`,
          name: typeof t[0] === 'string' ? t[0] : 'Tara',
          type: t[1] === 'p' ? 'por_palete' : 'por_caixa',
          unitWeightKg: typeof t[2] === 'number' ? t[2] : 0,
          quantity: typeof t[3] === 'number' ? t[3] : 0,
          totalKg: typeof t[4] === 'number' ? t[4] : 0,
        }))
      : [];

    return {
      id: `qr-${parsed.n || 'romaneio'}`,
      number: parsed.n || 'ROMANEIO',
      producerId: '',
      producerName: parsed.p || '—',
      varietyId: '',
      varietyName: parsed.vr || '—',
      harvestDate: parsed.h || '',
      notes: '',
      operator: parsed.o || '—',
      createdAt: parsed.c || '',
      pallets,
      totalBoxes: typeof parsed.b === 'number' ? parsed.b : 0,
      grossWeightKg: typeof parsed.g === 'number' ? parsed.g : 0,
      palletTareKg: typeof parsed.pt === 'number' ? parsed.pt : 0,
      boxTareKg: typeof parsed.bt === 'number' ? parsed.bt : 0,
      totalTareKg: typeof parsed.tt === 'number' ? parsed.tt : 0,
      tareBreakdown,
      totalWeightKg: typeof parsed.tw === 'number' ? parsed.tw : 0,
      isManual: parsed.m === 1,
      palletCount:
        typeof parsed.pc === 'number' ? parsed.pc : pallets.length,
    };
  } catch {
    return null;
  }
}

const QR_BASE_URL_STORAGE_KEY = 'safco_weighing_qr_base_url';
const QR_MODE_STORAGE_KEY = 'safco_weighing_qr_mode';

export type QrMode = 'text' | 'url';

export function getSavedQrBaseUrl(): string {
  try {
    return window.localStorage.getItem(QR_BASE_URL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveQrBaseUrl(url: string): void {
  try {
    const cleaned = url.trim();
    if (cleaned) {
      window.localStorage.setItem(QR_BASE_URL_STORAGE_KEY, cleaned);
    } else {
      window.localStorage.removeItem(QR_BASE_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

export function getSavedQrMode(): QrMode | null {
  try {
    const raw = window.localStorage.getItem(QR_MODE_STORAGE_KEY);
    return raw === 'text' || raw === 'url' ? raw : null;
  } catch {
    return null;
  }
}

export function saveQrMode(mode: QrMode | null): void {
  try {
    if (mode) {
      window.localStorage.setItem(QR_MODE_STORAGE_KEY, mode);
    } else {
      window.localStorage.removeItem(QR_MODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

export function resolveEffectiveQrMode(): QrMode {
  const saved = getSavedQrMode();
  if (saved) return saved;
  return getSavedQrBaseUrl() || !isLocalEnvironment() ? 'url' : 'text';
}

export function buildRomaneioQrUrl(
  record: RomaneioRecord,
  customBaseUrl?: string,
): string {
  const encoded = encodeRomaneioForQr(record);
  const rawBase = (customBaseUrl || '').trim();
  if (rawBase) {
    const normalized = rawBase.split('?')[0].split('#')[0].replace(/\/+$/, '');
    const withProtocol = /^https?:\/\//i.test(normalized)
      ? normalized
      : `http://${normalized}`;
    return `${withProtocol}/?r=${encoded}`;
  }
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}?r=${encoded}`;
}

export function isLocalEnvironment(): boolean {
  try {
    const { protocol, hostname } = window.location;
    return (
      protocol === 'file:' ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0'
    );
  } catch {
    return true;
  }
}

function formatWeightCompact(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

function formatDateCompact(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatRomaneioQrText(record: RomaneioRecord): string {
  const breakdown = record.tareBreakdown ?? [];
  const palletTares = breakdown.filter((t) => t.type === 'por_palete');
  const boxTares = breakdown.filter((t) => t.type === 'por_caixa');

  const perPalletDesc =
    palletTares.length > 0
      ? Math.round(
          palletTares.reduce((s, t) => s + t.unitWeightKg, 0) * 100,
        ) / 100
      : record.palletTareKg > 0 && record.pallets.length > 0
        ? Math.round((record.palletTareKg / record.pallets.length) * 100) / 100
        : 0;

  const palletCount = record.isManual
    ? (record.palletCount ?? record.pallets.length)
    : record.pallets.length;

  const lines: string[] = [
    `ROMANEIO ${record.number}`,
    `Prod: ${record.producerName}`,
    `Var: ${record.varietyName}`,
    `Col: ${formatDateCompact(record.harvestDate)} | Pal: ${palletCount} | Cx: ${record.totalBoxes} | Op: ${record.operator}`,
  ];

  if (record.isManual && record.pallets.length === 0) {
    lines.push('');
    lines.push('CAMINHAO JA PESADO NO TRAJETO');
    lines.push('Modo: Pesagem Manual (Sem taras)');
    lines.push(`LIQUIDO FINAL: ${formatWeightCompact(record.totalWeightKg)} kg`);
    return lines.join('\n');
  }

  lines.push('');
  lines.push(`PALETES (${palletCount}):`);

  record.pallets.forEach((p) => {
    const num = String(p.palletNumber).padStart(2, '0');
    if (perPalletDesc > 0) {
      const net = Math.round((p.weightKg - perPalletDesc) * 100) / 100;
      lines.push(
        `${num}: ${formatWeightCompact(p.weightKg)}kg (-${formatWeightCompact(perPalletDesc)} = ${formatWeightCompact(net)})`,
      );
    } else {
      lines.push(`${num}: ${formatWeightCompact(p.weightKg)}kg`);
    }
  });

  lines.push('');
  lines.push(`Bruto: ${formatWeightCompact(record.grossWeightKg)} kg`);

  if (breakdown.length > 0) {
    lines.push('Taras:');
    palletTares.forEach((t) => {
      lines.push(
        `- ${t.name} (${t.quantity}x${formatWeightCompact(t.unitWeightKg)}): -${formatWeightCompact(t.totalKg)} kg`,
      );
    });
    boxTares.forEach((t) => {
      lines.push(
        `- ${t.name} (${t.quantity}x${formatWeightCompact(t.unitWeightKg)}): -${formatWeightCompact(t.totalKg)} kg`,
      );
    });
  }

  lines.push(`Desc. Total: -${formatWeightCompact(record.totalTareKg)} kg`);
  lines.push(`LIQUIDO FINAL: ${formatWeightCompact(record.totalWeightKg)} kg`);

  return lines.join('\n');
}
