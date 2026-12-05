import {
  CurrencyCode,
  getCurrencyOption,
} from './currency';
import {
  DashboardSummary,
  EntryStatus,
  MoneyEntry,
  MoneyNote,
  NoteSummary,
  SavedUpiContact,
  SortOption,
} from '@/types/finance';
import type { MoneyThemeColors } from '../constants/money-theme';

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

export function toPaise(amount: number | string): number {
  if (typeof amount === 'number') {
    if (!Number.isFinite(amount)) return 0;
    return Math.round(amount * 100);
  }

  const normalized = String(amount).replace(/[^\d.]/g, '');
  if (!normalized || normalized === '.') return 0;
  const value = Number(normalized);
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

export function formatCurrency(paise: number, currencyCode?: CurrencyCode): string {
  const option = getCurrencyOption(currencyCode);
  const absPaise = Math.round(Math.abs(paise));
  const value = absPaise / 100;
  const hasDecimals = absPaise % 100 !== 0;
  const formatted = new Intl.NumberFormat(option.locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);

  return `${option.symbol}${option.spacedSymbol ? ' ' : ''}${formatted}`;
}

export function formatCurrencyCompact(paise: number, currencyCode?: CurrencyCode): string {
  return formatCurrency(paise, currencyCode);
}

export function getEntryAmount(entry: MoneyEntry): number {
  if (entry.status === 'CANCELLED') return 0;
  if (entry.status === 'PAID') return entry.amountPaise;
  return entry.amountPaise;
}

export function calculateDashboard(entries: MoneyEntry[]): DashboardSummary {
  const activeEntries = entries.filter((entry) => entry.status !== 'CANCELLED');
  const totalPaise = activeEntries.reduce((sum, entry) => sum + entry.amountPaise, 0);
  const paidPaise = activeEntries
    .filter((entry) => entry.status === 'PAID')
    .reduce((sum, entry) => sum + entry.amountPaise, 0);
  const pendingPaise = activeEntries
    .filter((entry) => entry.status === 'PENDING')
    .reduce((sum, entry) => sum + entry.amountPaise, 0);

  return {
    totalPaise,
    paidPaise,
    pendingPaise,
    paidPercent: totalPaise === 0 ? 0 : (paidPaise / totalPaise) * 100,
  };
}

export function getNoteSummary(note: MoneyNote, entries: MoneyEntry[]): NoteSummary {
  const noteEntries = entries.filter((entry) => entry.noteId === note.id && entry.status !== 'CANCELLED');
  const totalPaise = noteEntries.reduce((sum, entry) => sum + entry.amountPaise, 0);
  const paidPaise = noteEntries
    .filter((entry) => entry.status === 'PAID')
    .reduce((sum, entry) => sum + entry.amountPaise, 0);
  const pendingPaise = noteEntries
    .filter((entry) => entry.status === 'PENDING')
    .reduce((sum, entry) => sum + entry.amountPaise, 0);

  const budgetPaise = note.budgetPaise && note.budgetPaise > 0 ? note.budgetPaise : undefined;

  return {
    totalPaise,
    paidPaise,
    pendingPaise,
    entryCount: noteEntries.length,
    paidPercent: totalPaise === 0 ? 0 : (paidPaise / totalPaise) * 100,
    budgetPaise,
    unallocatedPaise: budgetPaise !== undefined ? budgetPaise - totalPaise : undefined,
    remainingToSpendPaise: budgetPaise !== undefined ? budgetPaise - paidPaise : undefined,
  };
}

function compareCreatedDesc(a: { id: string; createdAt: string }, b: { id: string; createdAt: string }): number {
  return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) || a.id.localeCompare(b.id);
}

export function sortNotes(notes: MoneyNote[], entries: MoneyEntry[], option: SortOption): MoneyNote[] {
  const sorted = [...notes];
  switch (option) {
    case 'title':
      return sorted.sort((a, b) => a.title.localeCompare(b.title) || compareCreatedDesc(a, b));
    case 'created':
      return sorted.sort(compareCreatedDesc);
    case 'updated':
      return sorted.sort(
        (a, b) =>
          (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) ||
          compareCreatedDesc(a, b),
      );
    default:
      return sorted.sort((a, b) => {
        const aCount = entries.filter((entry) => entry.noteId === a.id).length;
        const bCount = entries.filter((entry) => entry.noteId === b.id).length;
        return bCount - aCount || compareCreatedDesc(a, b);
      });
  }
}

export function sortEntries(entries: MoneyEntry[], option: SortOption): MoneyEntry[] {
  const sorted = [...entries];
  switch (option) {
    case 'title':
      return sorted.sort((a, b) => a.title.localeCompare(b.title) || compareCreatedDesc(a, b));
    case 'amount':
      return sorted.sort((a, b) => b.amountPaise - a.amountPaise || compareCreatedDesc(a, b));
    case 'created':
      return sorted.sort(compareCreatedDesc);
    default:
      return sorted.sort(
        (a, b) =>
          (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) ||
          compareCreatedDesc(a, b),
      );
  }
}

const DEFAULT_STATUS_COLORS: Pick<MoneyThemeColors, 'paid' | 'danger' | 'pending'> = {
  paid: '#34F5A5',
  danger: '#FF647C',
  pending: '#FF647C',
};

export function getStatusColor(
  status: EntryStatus,
  theme: Pick<MoneyThemeColors, 'paid' | 'danger' | 'pending'> = DEFAULT_STATUS_COLORS,
): string {
  switch (status) {
    case 'PAID':
      return theme.paid;
    case 'CANCELLED':
      return theme.danger;
    default:
      return theme.pending;
  }
}

export function safeDateLabel(date?: string): string {
  if (!date) return 'No due date';
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'No due date';
  return parsed.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function getSavedUpiContacts(
  entries: MoneyEntry[],
  customLabels: Record<string, string> = {},
): SavedUpiContact[] {
  const sorted = [...entries].sort(
    (a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0),
  );
  const seen = new Set<string>();
  const result: SavedUpiContact[] = [];

  for (const entry of sorted) {
    const trimmed = entry.recipientUpiId?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const customLabel = customLabels[key]?.trim();
    result.push({
      upiId: trimmed,
      label: customLabel || undefined,
      hasCustomLabel: Boolean(customLabel),
    });
  }

  return result;
}

export function getSavedUpiIds(entries: MoneyEntry[]): string[] {
  return getSavedUpiContacts(entries).map((contact) => contact.upiId);
}

export function formatNoteShareSummary(
  note: MoneyNote,
  entries: MoneyEntry[],
  currencyCode?: CurrencyCode,
): string {
  const noteEntries = entries.filter(
    (entry) => entry.noteId === note.id && entry.status !== 'CANCELLED',
  );
  const hasBudget = Boolean(note.budgetPaise && note.budgetPaise > 0);

  if (noteEntries.length === 0 && !hasBudget) {
    return `${note.title}\nNo items yet.`;
  }

  const summary = getNoteSummary(note, noteEntries);
  const paidPercent = Math.min(100, Math.round(summary.paidPercent));
  const lines = [note.title];

  if (summary.budgetPaise !== undefined && summary.unallocatedPaise !== undefined) {
    const balanceLabel =
      summary.unallocatedPaise < 0
        ? `Over by: ${formatCurrency(Math.abs(summary.unallocatedPaise), currencyCode)}`
        : `Left: ${formatCurrency(summary.unallocatedPaise, currencyCode)}`;
    lines.push(
      `Amount in: ${formatCurrency(summary.budgetPaise, currencyCode)} | Planned: ${formatCurrency(summary.totalPaise, currencyCode)} | ${balanceLabel}`,
    );
  }

  if (noteEntries.length > 0) {
    lines.push(
      `Total: ${formatCurrency(summary.totalPaise, currencyCode)} | Paid: ${formatCurrency(summary.paidPaise, currencyCode)} (${paidPercent}%) | Pending: ${formatCurrency(summary.pendingPaise, currencyCode)}`,
    );
  } else {
    lines.push('No items yet.');
  }

  const pendingEntries = sortEntries(
    noteEntries.filter((entry) => entry.status === 'PENDING'),
    'created',
  );
  const paidEntries = sortEntries(
    noteEntries.filter((entry) => entry.status === 'PAID'),
    'created',
  );

  if (pendingEntries.length > 0) {
    lines.push('', 'Pending:');
    for (const entry of pendingEntries) {
      lines.push(`- ${entry.title}: ${formatCurrency(entry.amountPaise, currencyCode)}`);
    }
  }

  if (paidEntries.length > 0) {
    lines.push('', 'Paid:');
    for (const entry of paidEntries) {
      const refSuffix = entry.paymentReference ? ` (Ref: ${entry.paymentReference})` : '';
      lines.push(`- ${entry.title}: ${formatCurrency(entry.amountPaise, currencyCode)}${refSuffix}`);
    }
  }

  return lines.join('\n');
}
