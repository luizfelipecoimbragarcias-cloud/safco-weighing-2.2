export type TareType = 'por_palete' | 'por_caixa';

export interface TareItem {
  id: string;
  name: string;
  type: TareType;
  weightKg: number;
  active: boolean;
  createdAt: string;
}

export interface ProducerItem {
  id: string;
  name: string;
  code: string;
  notes: string;
  createdAt: string;
}

export interface VarietyItem {
  id: string;
  name: string;
  code: string;
  notes: string;
  createdAt: string;
}

export interface PalletEntry {
  id: string;
  palletNumber: number;
  boxCount: number;
  weightKg: number;
  tareWeightKg: number;
  tareSummary: string;
  recordedAt: string;
}

export interface TareDeductionItem {
  id: string;
  name: string;
  type: TareType;
  unitWeightKg: number;
  quantity: number;
  totalKg: number;
}

export interface RomaneioRecord {
  id: string;
  number: string;
  producerId: string;
  producerName: string;
  varietyId: string;
  varietyName: string;
  harvestDate: string;
  notes: string;
  operator: string;
  createdAt: string;
  pallets: PalletEntry[];
  totalBoxes: number;
  grossWeightKg: number;
  palletTareKg: number;
  boxTareKg: number;
  totalTareKg: number;
  tareBreakdown?: TareDeductionItem[];
  totalWeightKg: number;
  isManual?: boolean;
  palletCount?: number;
}
