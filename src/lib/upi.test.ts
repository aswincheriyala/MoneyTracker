import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MoneyEntry } from '@/types/finance';
import {
  buildAndroidAppUri,
  buildIosAppUri,
  buildUpiUri,
  KNOWN_UPI_APPS,
  openUpiPaymentWithApp,
} from './upi';

const { startActivityAsyncMock, openURLMock } = vi.hoisted(() => ({
  startActivityAsyncMock: vi.fn(),
  openURLMock: vi.fn(),
}));

vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

vi.mock('expo-intent-launcher', () => ({
  startActivityAsync: startActivityAsyncMock,
  getApplicationIconAsync: vi.fn(),
}));

vi.mock('expo-linking', () => ({
  openURL: openURLMock,
  canOpenURL: vi.fn(),
}));

vi.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: () => null,
}));

const sampleEntry: MoneyEntry = {
  id: 'entry-123',
  userId: 'user-1',
  noteId: 'note-1',
  title: 'Electricity Bill',
  amountPaise: 150050,
  recipientUpiId: 'utility@okaxis',
  status: 'PENDING',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('UPI helpers', () => {
  beforeEach(() => {
    startActivityAsyncMock.mockReset();
    openURLMock.mockReset();
  });

  it('builds Android app-specific URIs for GPay, PhonePe, and Paytm', () => {
    const gpay = KNOWN_UPI_APPS.find((a) => a.id === 'gpay')!;
    const phonepe = KNOWN_UPI_APPS.find((a) => a.id === 'phonepe')!;
    const paytm = KNOWN_UPI_APPS.find((a) => a.id === 'paytm')!;

    expect(buildUpiUri(sampleEntry, 'Home Bills')).toMatch(/^upi:\/\/pay\?/);
    expect(buildAndroidAppUri(sampleEntry, 'Home Bills', gpay)).toMatch(/^tez:\/\/upi\/pay\?/);
    expect(buildAndroidAppUri(sampleEntry, 'Home Bills', phonepe)).toMatch(/^phonepe:\/\/pay\?/);
    expect(buildAndroidAppUri(sampleEntry, 'Home Bills', paytm)).toMatch(/^paytmmp:\/\/pay\?/);
  });

  it('builds iOS app-specific URIs with gpay://upi/pay for GPay', () => {
    const gpay = KNOWN_UPI_APPS.find((a) => a.id === 'gpay')!;
    const phonepe = KNOWN_UPI_APPS.find((a) => a.id === 'phonepe')!;

    expect(buildIosAppUri(sampleEntry, 'Home Bills', gpay)).toMatch(/^gpay:\/\/upi\/pay\?/);
    expect(buildIosAppUri(sampleEntry, 'Home Bills', phonepe)).toMatch(/^phonepe:\/\/pay\?/);
  });

  it('launches PhonePe with phonepe://pay instead of generic upi://pay on Android fallback', async () => {
    startActivityAsyncMock.mockResolvedValueOnce({ resultCode: -1 });
    const phonepe = KNOWN_UPI_APPS.find((a) => a.id === 'phonepe')!;

    const opened = await openUpiPaymentWithApp(sampleEntry, 'Home Bills', phonepe);

    expect(opened).toBe(true);
    expect(startActivityAsyncMock).toHaveBeenCalledTimes(1);
    const [action, params] = startActivityAsyncMock.mock.calls[0];
    expect(action).toBe('android.intent.action.VIEW');
    expect(params.data).toMatch(/^phonepe:\/\/pay\?/);
    expect(params.packageName).toBeUndefined();
  });

  it('returns false without falling back to generic upi:// when the picked app fails', async () => {
    startActivityAsyncMock.mockRejectedValueOnce(new Error('Activity not found'));
    const paytm = KNOWN_UPI_APPS.find((a) => a.id === 'paytm')!;

    const opened = await openUpiPaymentWithApp(sampleEntry, 'Home Bills', paytm);

    expect(opened).toBe(false);
    expect(openURLMock).not.toHaveBeenCalled();
  });
});
