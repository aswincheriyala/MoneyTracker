export type EntryStatus = 'PENDING' | 'PAID' | 'CANCELLED';
export type SortOption = 'updated' | 'title' | 'created' | 'amount';

export interface AppUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  isGuest?: boolean;
}

export interface MoneyNote {
  id: string;
  userId: string;
  title: string;
  budgetPaise?: number;
  colorKey?: TextNoteColor;
  createdAt: string;
  updatedAt: string;
}

export interface MoneyEntry {
  id: string;
  userId: string;
  noteId: string;
  title: string;
  amountPaise: number;
  recipientUpiId?: string;
  status: EntryStatus;
  paidAt?: string;
  paymentReference?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteSummary {
  totalPaise: number;
  paidPaise: number;
  pendingPaise: number;
  entryCount: number;
  paidPercent: number;
  budgetPaise?: number;
  unallocatedPaise?: number;
  remainingToSpendPaise?: number;
}

export interface DashboardSummary {
  totalPaise: number;
  paidPaise: number;
  pendingPaise: number;
  paidPercent: number;
}

export interface SavedUpiContact {
  upiId: string;
  label?: string;
  hasCustomLabel: boolean;
}

export type TextNoteColor = 'default' | 'pine' | 'sand' | 'clay' | 'lavender' | 'sky';
export type TextNoteSortOption = 'updated' | 'created' | 'title' | 'words';
export type TextNoteFilter = 'all' | 'pinned' | 'archived';

export interface TextNote {
  id: string;
  userId: string;
  title: string;
  content: string;
  contentFormat: 'plain';
  tags: string[];
  isPinned: boolean;
  isArchived: boolean;
  colorKey?: TextNoteColor;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}
