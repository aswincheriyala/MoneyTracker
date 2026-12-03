import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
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
  const statusColor = getStatusColor(entry.status, theme);
  const statusBg =
    entry.status === 'PAID'
      ? theme.paidSoft
      : entry.status === 'CANCELLED'
        ? theme.dangerSoft
        : theme.pendingSoft;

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
      {/* Title + Amount */}
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <Text style={[styles.title, isPaid && styles.titlePaid]} numberOfLines={2}>
            {entry.title}
          </Text>
        </View>

        <View style={styles.amountBlock}>
          <Text style={[styles.amount, isPaid && styles.amountPaid]}>
            {formatCurrency(entry.amountPaise, currency.code)}
          </Text>
          {selectionMode ? (
            <View style={[styles.selectionIndicator, selected && styles.selectionIndicatorSelected]}>
              {selected && <Feather name="check" size={13} color={theme.surface} />}
            </View>
          ) : (
            <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>{entry.status}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Optional UPI / Payment Reference Metadata */}
      {hasMeta && (
        <View style={styles.metaRow}>
          {entry.recipientUpiId ? (
            <View style={styles.metaChip}>
              <Feather name="at-sign" size={11} color={theme.muted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {upiLabel ? `${upiLabel} · ${entry.recipientUpiId}` : entry.recipientUpiId}
              </Text>
            </View>
          ) : null}
          {paidDateLabel ? (
            <View style={styles.metaChip}>
              <Feather name="check-circle" size={11} color={theme.paid} />
              <Text style={styles.metaText}>Paid {paidDateLabel}</Text>
            </View>
          ) : null}
          {isPaid && entry.paymentReference ? (
            <View style={styles.metaChip}>
              <Feather name="hash" size={11} color={theme.muted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {entry.paymentReference}
              </Text>
            </View>
          ) : null}
        </View>
      )}

      {/* Action Bar */}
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
              <Feather name="edit-2" size={14} color={theme.muted} />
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
              <Feather name="copy" size={14} color={theme.muted} />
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
              <Feather name="trash-2" size={14} color={theme.danger} />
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
                  <Feather name="check" size={13} color={theme.paid} />
                  <Text style={styles.markPaidText}>Mark paid</Text>
                </Pressable>
              ) : null}
              {onPay ? (
                <Pressable
                  style={({ pressed }) => [styles.payButton, pressed && styles.pressed]}
                  onPress={onPay}
                  accessibilityRole="button"
                >
                  <Text style={styles.payText}>Pay</Text>
                  <Feather name="arrow-up-right" size={13} color={theme.surface} />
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
                <Feather name="rotate-ccw" size={12} color={theme.muted} />
                <Text style={styles.markPendingText}>Mark pending</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 15,
      gap: 10,
    },
    cardPressed: {
      opacity: 0.94,
    },
    selectedCard: {
      borderColor: theme.pine,
      borderWidth: 1.5,
      backgroundColor: theme.surfaceSoft,
    },

    /* Header */
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
    },
    titleBlock: {
      flex: 1,
      minWidth: 0,
      paddingTop: 2,
    },
    title: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.ink,
      letterSpacing: -0.2,
    },
    titlePaid: {
      color: theme.muted,
    },
    amountBlock: {
      alignItems: 'flex-end',
      gap: 5,
    },
    amount: {
      fontSize: 18,
      fontWeight: '800',
      color: theme.ink,
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.3,
    },
    amountPaid: {
      color: theme.paid,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    statusText: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.4,
      textTransform: 'uppercase',
    },
    selectionIndicator: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: theme.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectionIndicatorSelected: {
      backgroundColor: theme.pine,
      borderColor: theme.pine,
    },

    /* Metadata */
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 10,
    },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      maxWidth: '100%',
    },
    metaText: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '500',
      flexShrink: 1,
    },

    /* Actions */
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: theme.line,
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
      backgroundColor: theme.dangerSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    paymentActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
    },
    payButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.pine,
      paddingHorizontal: 13,
      minHeight: 32,
      borderRadius: 10,
    },
    payText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 12,
    },
    markPaidButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderColor: theme.paid,
      borderWidth: 1,
      backgroundColor: theme.paidSoft,
      paddingHorizontal: 10,
      minHeight: 32,
      borderRadius: 10,
    },
    markPaidText: {
      color: theme.paid,
      fontWeight: '700',
      fontSize: 12,
    },
    markPendingButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderColor: theme.line,
      borderWidth: 1,
      backgroundColor: theme.surfaceSoft,
      paddingHorizontal: 11,
      minHeight: 32,
      borderRadius: 10,
    },
    markPendingText: {
      color: theme.muted,
      fontWeight: '700',
      fontSize: 12,
    },
    pressed: {
      opacity: 0.8,
      transform: [{ scale: 0.97 }],
    },
  });
