import {
  getCardElevation,
  getNeonGlow,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { formatCurrency, getStatusColor } from '@/lib/finance';
import { MoneyEntry } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface EntryItemProps {
  entry: MoneyEntry;
  upiLabel?: string;
  onEdit: () => void;
  onDelete: () => void;
  onClone: () => void;
  onPay?: () => void;
  onMarkPaid?: () => void;
  onMarkPending?: () => void;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  selectionMode?: boolean;
}

function formatPaidDate(iso?: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
}

export function EntryItem({
  entry,
  upiLabel,
  onEdit,
  onDelete,
  onClone,
  onPay,
  onMarkPaid,
  onMarkPending,
  onPress,
  onLongPress,
  selected = false,
  selectionMode = false,
}: EntryItemProps) {
  const theme = useMoneyTheme();
  const [currency] = useCurrencyPreference();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const isPaid = entry.status === 'PAID';
  const isCancelled = entry.status === 'CANCELLED';
  const statusColor = getStatusColor(entry.status, theme);
  const statusBg = isPaid
    ? theme.incomeSoft
    : isCancelled
      ? theme.errorSoft
      : theme.expenseSoft;
  const statusBorder = isPaid
    ? theme.incomeBorder
    : isCancelled
      ? theme.errorBorder
      : theme.expenseBorder;
  const stripeColor = isPaid ? theme.income : isCancelled ? theme.error : theme.expense;
  const statusIcon = isPaid ? 'check' : isCancelled ? 'slash' : 'clock';

  const paidDateLabel = isPaid ? formatPaidDate(entry.paidAt) : null;
  const hasMeta = Boolean(entry.recipientUpiId || paidDateLabel || (isPaid && entry.paymentReference));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.selectedCard,
        pressed && !selectionMode && styles.cardPressed,
      ]}
    >
      <View style={[styles.statusStripe, { backgroundColor: stripeColor }]} />

      <View style={styles.inner}>
        {/* Title + Status Icon Badge + Semantic Amount */}
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.statusIconCircle,
                { backgroundColor: statusBg, borderColor: statusBorder, borderWidth: 1 },
              ]}
            >
              <Feather name={statusIcon} size={14} color={statusColor} />
            </View>
            <View style={styles.titleBlock}>
              <Text style={[styles.title, isPaid && styles.titlePaid]} numberOfLines={2}>
                {entry.title}
              </Text>
              <Text style={styles.subStatusText}>
                {isPaid
                  ? paidDateLabel
                    ? `Settled ${paidDateLabel}`
                    : 'Paid'
                  : isCancelled
                    ? 'Cancelled'
                    : 'Payment due'}
              </Text>
            </View>
          </View>

          <View style={styles.amountBlock}>
            <Text style={[styles.amount, { color: isPaid ? theme.income : theme.expense }]}>
              {formatCurrency(entry.amountPaise, currency.code)}
            </Text>
            {selectionMode ? (
              <View style={[styles.selectionIndicator, selected && styles.selectionIndicatorSelected]}>
                {selected && <Feather name="check" size={13} color={theme.onPrimary} />}
              </View>
            ) : (
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusBg, borderColor: statusBorder, borderWidth: 1 },
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                <Text style={[styles.statusText, { color: statusColor }]}>{entry.status}</Text>
              </View>
            )}
          </View>
        </View>

        {/* UPI / Reference Metadata Chips */}
        {hasMeta && (
          <View style={styles.metaRow}>
            {entry.recipientUpiId ? (
              <View style={styles.upiMetaChip}>
                <Feather name="at-sign" size={11} color={theme.info} />
                <Text style={styles.upiMetaText} numberOfLines={1}>
                  {upiLabel ? `${upiLabel} · ${entry.recipientUpiId}` : entry.recipientUpiId}
                </Text>
              </View>
            ) : null}

            {isPaid && entry.paymentReference ? (
              <View style={styles.refMetaChip}>
                <Feather name="hash" size={11} color={theme.primaryText} />
                <Text style={styles.refMetaText} numberOfLines={1}>
                  {entry.paymentReference}
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {/* Action Footer */}
        {!selectionMode && (
          <View style={styles.actionRow}>
            <View style={styles.iconActions}>
              <Pressable
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
                onPress={(event) => {
                  event.stopPropagation();
                  onEdit();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Edit item"
              >
                <Feather name="edit-2" size={13.5} color={theme.textSecondary} />
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
                onPress={(event) => {
                  event.stopPropagation();
                  onClone();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Duplicate item"
              >
                <Feather name="copy" size={13.5} color={theme.textSecondary} />
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.deleteIconButton, pressed && styles.pressed]}
                onPress={(event) => {
                  event.stopPropagation();
                  onDelete();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Delete item"
              >
                <Feather name="trash-2" size={13.5} color={theme.error} />
              </Pressable>
            </View>

            {entry.status === 'PENDING' && (onPay || onMarkPaid) ? (
              <View style={styles.paymentActions}>
                {onMarkPaid ? (
                  <Pressable
                    style={({ pressed }) => [styles.markPaidButton, pressed && styles.pressed]}
                    onPress={onMarkPaid}
                    accessibilityRole="button"
                  >
                    <Feather name="check" size={13} color={theme.income} />
                    <Text style={styles.markPaidText}>Mark paid</Text>
                  </Pressable>
                ) : null}
                {onPay ? (
                  <Pressable
                    style={({ pressed }) => [styles.payButton, pressed && styles.pressed]}
                    onPress={onPay}
                    accessibilityRole="button"
                  >
                    <Text style={styles.payText}>Pay UPI</Text>
                    <Feather name="arrow-up-right" size={13} color={theme.onPrimary} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {isPaid && onMarkPending ? (
              <View style={styles.paymentActions}>
                <Pressable
                  style={({ pressed }) => [styles.markPendingButton, pressed && styles.pressed]}
                  onPress={onMarkPending}
                  accessibilityRole="button"
                >
                  <Feather name="rotate-ccw" size={12} color={theme.textSecondary} />
                  <Text style={styles.markPendingText}>Reopen</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        )}
      </View>
    </Pressable>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      backgroundColor: theme.surface,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: theme.divider,
      overflow: 'hidden',
      ...getCardElevation(theme, 'subtle'),
    },
    cardPressed: {
      opacity: 0.93,
    },
    selectedCard: {
      borderColor: theme.primary,
      borderWidth: 1.5,
      backgroundColor: theme.primarySoft,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.28)', 12) : {}),
    },
    statusStripe: {
      width: 4,
    },
    inner: {
      flex: 1,
      padding: 14,
      gap: 11,
    },

    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
    },
    titleRow: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      minWidth: 0,
    },
    statusIconCircle: {
      width: 34,
      height: 34,
      borderRadius: Radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    titleBlock: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    title: {
      fontSize: 15.5,
      fontWeight: '700',
      color: theme.textPrimary,
      letterSpacing: -0.2,
    },
    titlePaid: {
      color: theme.textSecondary,
    },
    subStatusText: {
      fontSize: 11.5,
      color: theme.textTertiary,
      fontWeight: '500',
    },

    amountBlock: {
      alignItems: 'flex-end',
      gap: 5,
    },
    amount: {
      fontSize: 17,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.3,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4.5,
      borderRadius: Radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    statusDot: {
      width: 5.5,
      height: 5.5,
      borderRadius: 3,
    },
    statusText: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    selectionIndicator: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: theme.textTertiary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectionIndicatorSelected: {
      borderColor: theme.primary,
      backgroundColor: theme.primary,
    },

    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    upiMetaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.infoSoft,
      borderWidth: 1,
      borderColor: theme.infoBorder,
      borderRadius: Radii.pill,
      paddingHorizontal: 9,
      paddingVertical: 4,
      maxWidth: '100%',
    },
    upiMetaText: {
      color: theme.info,
      fontSize: 11.5,
      fontWeight: '600',
      flexShrink: 1,
    },
    refMetaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.primarySoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 9,
      paddingVertical: 4,
      maxWidth: '100%',
    },
    refMetaText: {
      color: theme.primaryText,
      fontSize: 11.5,
      fontWeight: '600',
      flexShrink: 1,
    },

    actionRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.divider,
      gap: 8,
    },
    iconActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    iconButton: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteIconButton: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.errorSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    paymentActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    markPaidButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: Radii.pill,
      backgroundColor: theme.incomeSoft,
      borderWidth: 1,
      borderColor: theme.incomeBorder,
    },
    markPaidText: {
      color: theme.income,
      fontSize: 12,
      fontWeight: '700',
    },
    payButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.primary,
      borderRadius: Radii.pill,
      paddingHorizontal: 13,
      paddingVertical: 7.5,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.35)', 10) : {}),
    },
    payText: {
      color: theme.onPrimary,
      fontSize: 12,
      fontWeight: '800',
    },
    markPendingButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: Radii.pill,
      backgroundColor: theme.surfaceSoft,
    },
    markPendingText: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    pressed: {
      opacity: 0.72,
    },
  });
