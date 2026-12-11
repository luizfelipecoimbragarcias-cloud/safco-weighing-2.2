import test from 'node:test';
import assert from 'node:assert/strict';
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
} from './discardControl';
import { DiscardControlRecord } from '../types/discard';

test('parseWeightInput, parseNonNegativeDecimalInput and parseBoxCountInput validate Brazilian formats', () => {
  assert.equal(parseWeightInput('42,5'), 42.5);
  assert.equal(parseWeightInput('100.25'), 100.25);
  assert.equal(parseWeightInput('0'), null);
  assert.equal(parseWeightInput('-5'), null);
  assert.equal(parseWeightInput('abc'), null);

  assert.equal(parseNonNegativeDecimalInput(''), 0);
  assert.equal(parseNonNegativeDecimalInput('0'), 0);
  assert.equal(parseNonNegativeDecimalInput('1,85'), 1.85);
  assert.equal(parseNonNegativeDecimalInput('-1'), null);

  assert.equal(parseBoxCountInput(''), 0);
  assert.equal(parseBoxCountInput('0'), 0);
  assert.equal(parseBoxCountInput('24'), 24);
  assert.equal(parseBoxCountInput('2.5'), null);
  assert.equal(parseBoxCountInput('-3'), null);
});

test('deriveDefaultTareConfigFromActiveTares sums only active pallet and box tares', () => {
  const cfg = deriveDefaultTareConfigFromActiveTares([
    {
      id: 't1',
      name: 'Palete PBR',
      type: 'por_palete',
      weightKg: 25,
      active: true,
      createdAt: '10/12/2026',
    },
    {
      id: 't2',
      name: 'Palete Antigo',
      type: 'por_palete',
      weightKg: 30,
      active: false,
      createdAt: '10/12/2026',
    },
    {
      id: 't3',
      name: 'Caixa Plástica',
      type: 'por_caixa',
      weightKg: 1.8,
      active: true,
      createdAt: '10/12/2026',
    },
  ]);

  assert.equal(cfg.palletJackKg, 0);
  assert.equal(cfg.palletKg, 25);
  assert.equal(cfg.boxUnitKg, 1.8);
});

test('calculateEntryTareAndNet deducts pallet jack, pallet, and boxes from gross weight', () => {
  const calc = calculateEntryTareAndNet({
    grossWeightKg: 500,
    palletJackKg: 55,
    palletKg: 25,
    boxCount: 20,
    boxUnitKg: 1.8,
    includePalletJack: true,
    includePallet: true,
  });

  assert.equal(calc.grossWeightKg, 500);
  assert.equal(calc.palletJackTareKg, 55);
  assert.equal(calc.palletTareKg, 25);
  assert.equal(calc.boxCount, 20);
  assert.equal(calc.boxTareKg, 36);
  assert.equal(calc.totalTareKg, 116);
  assert.equal(calc.netWeightKg, 384);

  const withoutJack = calculateEntryTareAndNet({
    grossWeightKg: 500,
    palletJackKg: 55,
    palletKg: 25,
    boxCount: 20,
    boxUnitKg: 1.8,
    includePalletJack: false,
    includePallet: true,
  });

  assert.equal(withoutJack.palletJackTareKg, 0);
  assert.equal(withoutJack.totalTareKg, 61);
  assert.equal(withoutJack.netWeightKg, 439);
});

test('addDiscardEntry, removeDiscardEntry and calculateDiscardSummary track sequential pallets and boxes', () => {
  const calc1 = calculateEntryTareAndNet({
    grossWeightKg: 200,
    palletJackKg: 50,
    palletKg: 25,
    boxCount: 10,
    boxUnitKg: 2,
  }); // totalTare = 95, net = 105

  const calc2 = calculateEntryTareAndNet({
    grossWeightKg: 150,
    palletJackKg: 50,
    palletKg: 25,
    boxCount: 5,
    boxUnitKg: 2,
  }); // totalTare = 85, net = 65

  let entries = addDiscardEntry([], {
    id: 'p1',
    calculation: calc1,
    reason: 'Maduro',
    recordedAt: '10:00:00',
  });
  entries = addDiscardEntry(entries, {
    id: 'p2',
    calculation: calc2,
    reason: 'Avaria',
    recordedAt: '10:02:00',
  });

  assert.equal(entries.length, 2);
  assert.equal(entries[0].sequence, 1);
  assert.equal(entries[1].sequence, 2);

  const summary = calculateDiscardSummary(1000, entries);
  assert.equal(summary.totalGrossDiscardedKg, 350);
  assert.equal(summary.totalPalletJackTareKg, 100);
  assert.equal(summary.totalPalletTareKg, 50);
  assert.equal(summary.totalBoxTareKg, 30);
  assert.equal(summary.totalTareKg, 180);
  assert.equal(summary.totalDiscardBoxes, 15);
  assert.equal(summary.totalDiscardedKg, 170);
  assert.equal(summary.utilizedKg, 830);
  assert.equal(summary.discardPercent, 17);
  assert.equal(summary.utilizedPercent, 83);
  assert.equal(summary.exceededByKg, 0);

  entries = removeDiscardEntry(entries, 'p1');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].sequence, 1);
  assert.equal(entries[0].id, 'p2');

  const afterRemove = calculateDiscardSummary(1000, entries);
  assert.equal(afterRemove.totalDiscardedKg, 65);
  assert.equal(afterRemove.totalDiscardBoxes, 5);
  assert.equal(afterRemove.utilizedKg, 935);
});

test('calculateDiscardSummary handles legacy entries and overflow clamping cleanly', () => {
  const summary = calculateDiscardSummary(100, [
    { id: 'legacy-1', sequence: 1, weightKg: 120, reason: '', recordedAt: '' },
  ]);

  assert.equal(summary.totalGrossDiscardedKg, 120);
  assert.equal(summary.totalDiscardedKg, 120);
  assert.equal(summary.utilizedKg, 0);
  assert.equal(summary.exceededByKg, 20);
  assert.equal(summary.discardPercent, 120);
  assert.equal(summary.utilizedPercent, 0);
});

test('computeGlobalDiscardTotals aggregates pallets, boxes, and net weights across romaneios', () => {
  const romaneios = [
    { id: 'r1', totalWeightKg: 1000 },
    { id: 'r2', totalWeightKg: 500 },
  ];

  const calc = calculateEntryTareAndNet({
    grossWeightKg: 300,
    palletJackKg: 50,
    palletKg: 25,
    boxCount: 15,
    boxUnitKg: 1.5,
  }); // totalTare = 97.5, net = 202.5

  const discardMap: Record<string, DiscardControlRecord> = {
    r1: {
      romaneioId: 'r1',
      romaneioNumber: 'ROM-0001',
      producerName: 'Produtor A',
      varietyName: 'Papaya',
      harvestDate: '2026-12-10',
      netWeightKg: 1000,
      entries: addDiscardEntry([], {
        id: 'e1',
        calculation: calc,
        recordedAt: '09:00:00',
      }),
      updatedAt: '10/12/2026',
    },
  };

  const totals = computeGlobalDiscardTotals(romaneios, discardMap);
  assert.equal(totals.romaneioCount, 2);
  assert.equal(totals.romaneiosWithDiscardCount, 1);
  assert.equal(totals.totalNetWeightKg, 1500);
  assert.equal(totals.totalDiscardedKg, 202.5);
  assert.equal(totals.totalUtilizedKg, 1297.5);
  assert.equal(totals.totalDiscardBoxes, 15);
  assert.equal(totals.totalDiscardPallets, 1);
  assert.equal(totals.discardPercent, 13.5);
  assert.equal(totals.utilizedPercent, 86.5);
});
