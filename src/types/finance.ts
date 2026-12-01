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
