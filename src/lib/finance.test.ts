import { describe, expect, it } from 'vitest';

import type { MoneyEntry, MoneyNote } from '@/types/finance';
import {
  calculateDashboard,
  formatCurrency,
  formatNoteShareSummary,
  getNoteSummary,
  getSavedUpiContacts,
  getSavedUpiIds,
  toPaise,
} from './finance';

const note: MoneyNote = {
  id: 'note-1',
  userId: 'user-1',
  title: 'January Spends',
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
};

const entries: MoneyEntry[] = [
  {
    id: 'entry-1',
    userId: 'user-1',
    noteId: 'note-1',
    title: 'LIC Premium',
    amountPaise: 200000,
    status: 'PENDING',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'entry-2',
    userId: 'user-1',
    noteId: 'note-1',
    title: 'SIP',
    amountPaise: 1000000,
    status: 'PAID',
    paidAt: '2025-01-02T00:00:00.000Z',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'entry-3',
    userId: 'user-1',
    noteId: 'note-1',
    title: 'Cancelled item',
    amountPaise: 300000,
    status: 'CANCELLED',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
];

describe('finance helpers', () => {
  it('parses decimal currency strings without floating point drift', () => {
    expect(toPaise('$1,250.50')).toBe(125050);
    expect(toPaise('€1,250.50')).toBe(125050);
    expect(toPaise('₹1,250.50')).toBe(125050);
    expect(toPaise('999')).toBe(99900);
  });

  it('defaults to USD and formats multiple currencies cleanly', () => {
    expect(formatCurrency(200000)).toBe('$2,000');
    expect(formatCurrency(125050)).toBe('$1,250.50');
    expect(formatCurrency(200000, 'EUR')).toBe('€2,000');
    expect(formatCurrency(200000, 'GBP')).toBe('£2,000');
    expect(formatCurrency(200000, 'AED')).toBe('AED 2,000');
    expect(formatCurrency(12505000, 'INR')).toBe('₹1,25,050');
    expect(formatCurrency(200000, 'INR')).toBe('₹2,000');
  });

  it('calculates active totals, paid totals, and overdue totals correctly', () => {
    const summary = calculateDashboard(entries);
    expect(summary.totalPaise).toBe(1200000);
    expect(summary.paidPaise).toBe(1000000);
    expect(summary.pendingPaise).toBe(200000);
  });

  it('returns safe note totals and zero values for empty notes', () => {
    const summary = getNoteSummary(note, []);
    expect(summary.totalPaise).toBe(0);
    expect(summary.paidPercent).toBe(0);
    expect(summary.entryCount).toBe(0);
  });

  it('returns unique saved UPI IDs ordered by most recently updated', () => {
    const upiEntries: MoneyEntry[] = [
      { ...entries[0], id: 'e-1', recipientUpiId: 'alice@okicici', updatedAt: '2025-01-01T00:00:00.000Z' },
      { ...entries[0], id: 'e-2', recipientUpiId: '  bob@ybl ', updatedAt: '2025-01-03T00:00:00.000Z' },
      { ...entries[0], id: 'e-3', recipientUpiId: 'ALICE@okicici', updatedAt: '2025-01-04T00:00:00.000Z' },
      { ...entries[0], id: 'e-4', recipientUpiId: '   ', updatedAt: '2025-01-05T00:00:00.000Z' },
      { ...entries[0], id: 'e-5', recipientUpiId: undefined, updatedAt: '2025-01-06T00:00:00.000Z' },
    ];

    expect(getSavedUpiIds(upiEntries)).toEqual(['ALICE@okicici', 'bob@ybl']);
  });

  it('formats a readable shareable text summary for a note', () => {
    const shareEntries: MoneyEntry[] = [
      { ...entries[0], title: 'Electricity', amountPaise: 600000, status: 'PENDING' },
      {
        ...entries[1],
        title: 'House Rent',
        amountPaise: 1800000,
        status: 'PAID',
        paymentReference: 'UTR9988',
      },
      { ...entries[2], title: 'Skipped', amountPaise: 100000, status: 'CANCELLED' },
    ];

    expect(formatNoteShareSummary(note, shareEntries)).toBe(
      [
        'January Spends',
        'Total: $24,000 | Paid: $18,000 (75%) | Pending: $6,000',
        '',
        'Pending:',
        '- Electricity: $6,000',
        '',
        'Paid:',
        '- House Rent: $18,000 (Ref: UTR9988)',
      ].join('\n'),
    );
    expect(formatNoteShareSummary(note, shareEntries, 'INR')).toContain(
      'Total: ₹24,000 | Paid: ₹18,000 (75%) | Pending: ₹6,000',
    );
    expect(formatNoteShareSummary(note, [])).toBe('January Spends\nNo items yet.');
  });

  it('calculates allocated vs unallocated and over-budget amounts when budgetPaise is set', () => {
    const budgetedNote: MoneyNote = { ...note, budgetPaise: 5000000 }; // $50,000
    const summary = getNoteSummary(budgetedNote, entries); // $12,000 active ($10,000 paid, $2,000 pending)

    expect(summary.budgetPaise).toBe(5000000);
    expect(summary.unallocatedPaise).toBe(3800000); // $38,000 left
    expect(summary.remainingToSpendPaise).toBe(4000000); // $40,000 cash left

    const overBudgetNote: MoneyNote = { ...note, budgetPaise: 1000000 }; // $10,000
    const overSummary = getNoteSummary(overBudgetNote, entries);
    expect(overSummary.unallocatedPaise).toBe(-200000); // -$2,000 over
    expect(formatNoteShareSummary(budgetedNote, entries)).toContain(
      'Amount in: $50,000 | Planned: $12,000 | Left: $38,000',
    );
  });

  it('returns saved UPI contacts with custom nicknames only and no item-title fallback', () => {
    const upiEntries: MoneyEntry[] = [
      {
        ...entries[0],
        id: 'e-1',
        title: 'Old Rent',
        recipientUpiId: '9876543210@ybl',
        updatedAt: '2025-01-01T00:00:00.000Z',
      },
      {
        ...entries[0],
        id: 'e-2',
        title: 'January Rent',
        recipientUpiId: '9876543210@ybl',
        updatedAt: '2025-01-04T00:00:00.000Z',
      },
      {
        ...entries[0],
        id: 'e-3',
        title: 'Milk Delivery',
        recipientUpiId: 'dairy@okicici',
        updatedAt: '2025-01-03T00:00:00.000Z',
      },
    ];

    expect(
      getSavedUpiContacts(upiEntries, { '9876543210@ybl': 'Ravi · Landlord' }),
    ).toEqual([
      { upiId: '9876543210@ybl', label: 'Ravi · Landlord', hasCustomLabel: true },
      { upiId: 'dairy@okicici', label: undefined, hasCustomLabel: false },
    ]);
  });
});
