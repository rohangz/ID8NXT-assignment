export const outcomes = {
  COMPLETED: 'Visit completed',
  FOLLOW_UP: 'Follow-up required',
  NOT_INTERESTED: 'Not interested',
  SHOP_CLOSED: 'Shop closed',
  UNAVAILABLE: 'Person unavailable',
  OTHER: 'Other',
} as const;

export type Outcome = keyof typeof outcomes;

export type VisitDraft = {
  shopName: string;
  outcome: Outcome;
  note: string;
  location?: { latitude: number; longitude: number };
};

export type Visit = {
  id: string;
  shopName: string;
  outcome: Outcome;
  note: string | null;
  latitude: number | null;
  longitude: number | null;
  visitedAt: number;
  createdAt: number;
  updatedAt: number;
  syncedAt: number | null;
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
};
