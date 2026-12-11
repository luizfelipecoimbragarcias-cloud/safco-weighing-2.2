import {
  DiscardControlRecord,
  DiscardEntry,
  DiscardTareConfig,
} from '../types/discard';
import { RomaneioRecord, TareItem } from '../types/romaneio';

export interface DiscardEntryCalculation {
  grossWeightKg: number;
  palletJackTareKg: number;
  palletTareKg: number;
  boxCount: number;
  boxUnitTareKg: number;
  boxTareKg: number;
  totalTareKg: number;
  netWeightKg: number;
}

export interface DiscardSummary {
  netWeightKg: number;
  totalGrossDiscardedKg: number;
  totalPalletJackTareKg: number;
  totalPalletTareKg: number;
  totalBoxTareKg: number;
  totalTareKg: number;
  totalDiscardBoxes: number;
  totalDiscardedKg: number;
  utilizedKg: number;
  exceededByKg: number;
  discardPercent: number;
  utilizedPercent: number;
  entryCount: number;
}

export interface GlobalDiscardTotals {
  romaneioCount: number;
  romaneiosWithDiscardCount: number;
  totalNetWeightKg: number;
  totalDiscardedKg: number;
  totalUtilizedKg: number;
  totalDiscardBoxes: number;
  totalDiscardPallets: number;
  discardPercent: number;
  utilizedPercent: number;
}

export function roundKg(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function roundTareKg(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 1000) / 1000;
}

export function parseWeightInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseFloat(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return roundKg(parsed);
}

export function parseNonNegativeDecimalInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return 0;
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseFloat(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return roundTareKg(parsed);
}

export function parseBoxCountInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return 0;
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

export function deriveDefaultTareConfigFromActiveTares(
  tares: ReadonlyArray<TareItem>,
): DiscardTareConfig {
  let palletKg = 0;
  let boxUnitKg = 0;
  for (const t of tares) {
    if (!t.active) continue;
    if (t.type === 'por_palete') {
      palletKg = roundTareKg(palletKg + Math.max(0, t.weightKg || 0));
    } else if (t.type === 'por_caixa') {
      boxUnitKg = roundTareKg(boxUnitKg + Math.max(0, t.weightKg || 0));
    }
  }
  return {
    palletJackKg: 0,
    palletKg,
    boxUnitKg,
  };
}

export function calculateEntryTareAndNet(params: {
  grossWeightKg: number;
  palletJackKg: number;
  palletKg: number;
  boxCount: number;
  boxUnitKg: number;
  includePalletJack?: boolean;
  includePallet?: boolean;
}): DiscardEntryCalculation {
  const grossWeightKg = Math.max(0, roundKg(params.grossWeightKg));
  const palletJackTareKg =
    params.includePalletJack === false
      ? 0
      : Math.max(0, roundTareKg(params.palletJackKg));
  const palletTareKg =
    params.includePallet === false
      ? 0
      : Math.max(0, roundTareKg(params.palletKg));
  const boxCount = Math.max(0, Math.floor(params.boxCount || 0));
  const boxUnitTareKg = Math.max(0, roundTareKg(params.boxUnitKg));
  const boxTareKg = roundKg(boxCount * boxUnitTareKg);
  const totalTareKg = roundKg(palletJackTareKg + palletTareKg + boxTareKg);
  const netWeightKg = roundKg(grossWeightKg - totalTareKg);

  return {
    grossWeightKg,
    palletJackTareKg,
    palletTareKg,
    boxCount,
    boxUnitTareKg,
    boxTareKg,
    totalTareKg,
    netWeightKg,
  };
}

export function normalizeDiscardEntry(
  raw: Partial<DiscardEntry>,
  fallbackSequence: number,
): DiscardEntry {
  const weightKg = Math.max(0, roundKg(raw.weightKg ?? 0));
  const totalTareKg = Math.max(0, roundKg(raw.totalTareKg ?? 0));
  const grossWeightKg =
    typeof raw.grossWeightKg === 'number' && Number.isFinite(raw.grossWeightKg)
      ? Math.max(0, roundKg(raw.grossWeightKg))
      : roundKg(weightKg + totalTareKg);

  return {
    id: raw.id || `${Date.now()}-${fallbackSequence}`,
    sequence:
      typeof raw.sequence === 'number' && raw.sequence > 0
        ? raw.sequence
        : fallbackSequence,
    grossWeightKg,
    palletJackTareKg: Math.max(0, roundTareKg(raw.palletJackTareKg ?? 0)),
    palletTareKg: Math.max(0, roundTareKg(raw.palletTareKg ?? 0)),
    boxCount: Math.max(0, Math.floor(raw.boxCount ?? 0)),
    boxUnitTareKg: Math.max(0, roundTareKg(raw.boxUnitTareKg ?? 0)),
    boxTareKg: Math.max(0, roundKg(raw.boxTareKg ?? 0)),
    totalTareKg,
    weightKg,
    reason: (raw.reason ?? '').trim(),
    recordedAt: raw.recordedAt || '',
  };
}

export function calculateDiscardSummary(
  netWeightKg: number,
  entries: ReadonlyArray<Partial<DiscardEntry>>,
): DiscardSummary {
  const safeNetKg = Math.max(0, roundKg(netWeightKg));

  let totalGrossDiscardedKg = 0;
  let totalPalletJackTareKg = 0;
  let totalPalletTareKg = 0;
  let totalBoxTareKg = 0;
  let totalTareKg = 0;
  let totalDiscardBoxes = 0;
  let totalDiscardedKg = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const normalized = normalizeDiscardEntry(entries[i], i + 1);
    totalGrossDiscardedKg = roundKg(
      totalGrossDiscardedKg + normalized.grossWeightKg,
    );
    totalPalletJackTareKg = roundKg(
      totalPalletJackTareKg + normalized.palletJackTareKg,
    );
    totalPalletTareKg = roundKg(totalPalletTareKg + normalized.palletTareKg);
    totalBoxTareKg = roundKg(totalBoxTareKg + normalized.boxTareKg);
    totalTareKg = roundKg(totalTareKg + normalized.totalTareKg);
    totalDiscardBoxes += normalized.boxCount;
    totalDiscardedKg = roundKg(totalDiscardedKg + normalized.weightKg);
  }

  const rawRemaining = roundKg(safeNetKg - totalDiscardedKg);
  const utilizedKg = Math.max(0, rawRemaining);
  const exceededByKg = rawRemaining < 0 ? roundKg(Math.abs(rawRemaining)) : 0;

  const discardPercent =
    safeNetKg > 0 ? roundKg((totalDiscardedKg / safeNetKg) * 100) : 0;
  const utilizedPercent =
    safeNetKg > 0 ? roundKg((utilizedKg / safeNetKg) * 100) : 0;

  return {
    netWeightKg: safeNetKg,
    totalGrossDiscardedKg,
    totalPalletJackTareKg,
    totalPalletTareKg,
    totalBoxTareKg,
    totalTareKg,
    totalDiscardBoxes,
    totalDiscardedKg,
    utilizedKg,
    exceededByKg,
    discardPercent,
    utilizedPercent,
    entryCount: entries.length,
  };
}

export function addDiscardEntry(
  entries: ReadonlyArray<DiscardEntry>,
  params: {
    id: string;
    calculation: DiscardEntryCalculation;
    reason?: string;
    recordedAt: string;
  },
): DiscardEntry[] {
  const { calculation } = params;
  const nextEntry: DiscardEntry = {
    id: params.id,
    sequence: entries.length + 1,
    grossWeightKg: calculation.grossWeightKg,
    palletJackTareKg: calculation.palletJackTareKg,
    palletTareKg: calculation.palletTareKg,
    boxCount: calculation.boxCount,
    boxUnitTareKg: calculation.boxUnitTareKg,
    boxTareKg: calculation.boxTareKg,
    totalTareKg: calculation.totalTareKg,
    weightKg: calculation.netWeightKg,
    reason: (params.reason ?? '').trim(),
    recordedAt: params.recordedAt,
  };
  return [...entries, nextEntry];
}

export function removeDiscardEntry(
  entries: ReadonlyArray<DiscardEntry>,
  entryId: string,
): DiscardEntry[] {
  return entries
    .filter((entry) => entry.id !== entryId)
    .map((entry, idx) => ({
      ...entry,
      sequence: idx + 1,
    }));
}

export function computeGlobalDiscardTotals(
  romaneios: ReadonlyArray<Pick<RomaneioRecord, 'id' | 'totalWeightKg'>>,
  discardMap: Record<string, DiscardControlRecord | undefined>,
): GlobalDiscardTotals {
  let totalNetWeightKg = 0;
  let totalDiscardedKg = 0;
  let totalUtilizedKg = 0;
  let totalDiscardBoxes = 0;
  let totalDiscardPallets = 0;
  let romaneiosWithDiscardCount = 0;

  for (const rom of romaneios) {
    const netKg = Math.max(0, roundKg(rom.totalWeightKg));
    const entries = discardMap[rom.id]?.entries ?? [];
    if (entries.length > 0) {
      romaneiosWithDiscardCount += 1;
    }
    const summary = calculateDiscardSummary(netKg, entries);
    totalNetWeightKg = roundKg(totalNetWeightKg + summary.netWeightKg);
    totalDiscardedKg = roundKg(totalDiscardedKg + summary.totalDiscardedKg);
    totalUtilizedKg = roundKg(totalUtilizedKg + summary.utilizedKg);
    totalDiscardBoxes += summary.totalDiscardBoxes;
    totalDiscardPallets += summary.entryCount;
  }

  const discardPercent =
    totalNetWeightKg > 0
      ? roundKg((totalDiscardedKg / totalNetWeightKg) * 100)
      : 0;
  const utilizedPercent =
    totalNetWeightKg > 0
      ? roundKg((totalUtilizedKg / totalNetWeightKg) * 100)
      : 0;

  return {
    romaneioCount: romaneios.length,
    romaneiosWithDiscardCount,
    totalNetWeightKg,
    totalDiscardedKg,
    totalUtilizedKg,
    totalDiscardBoxes,
    totalDiscardPallets,
    discardPercent,
    utilizedPercent,
  };
}
