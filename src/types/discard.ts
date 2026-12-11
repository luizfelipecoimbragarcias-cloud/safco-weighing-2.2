export interface DiscardTareConfig {
  palletJackKg: number;
  palletKg: number;
  boxUnitKg: number;
}

export interface DiscardEntry {
  id: string;
  sequence: number;
  grossWeightKg: number;
  palletJackTareKg: number;
  palletTareKg: number;
  boxCount: number;
  boxUnitTareKg: number;
  boxTareKg: number;
  totalTareKg: number;
  weightKg: number;
  reason: string;
  recordedAt: string;
}

export interface DiscardControlRecord {
  romaneioId: string;
  romaneioNumber: string;
  producerName: string;
  varietyName: string;
  harvestDate: string;
  netWeightKg: number;
  entries: DiscardEntry[];
  updatedAt: string;
}
