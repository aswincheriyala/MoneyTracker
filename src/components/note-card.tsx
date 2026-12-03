
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { formatCurrency, getNoteSummary } from '@/lib/finance';
import { MoneyEntry, MoneyNote } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { useMemo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

interface NoteCardProps {
  note: MoneyNote;
  entries: MoneyEntry[];
  onPress: () => void;
  onEdit: () => void;
  onClone: () => void;
  onDelete: () => void;
  onLongPress: () => void;
  selected: boolean;
  selectionMode: boolean;
}

export function NoteCard({
  note,
  entries,
  onPress,
  onEdit,
  onClone,
  onDelete,
  onLongPress,
  selected,
  selectionMode,
}: NoteCardProps) {
  const theme = useMoneyTheme();
  const [currency] = useCurrencyPreference();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const summary = getNoteSummary(note, entries);

  const paidPercent = Math.min(
    Math.max(Number(summary.paidPercent) || 0, 0),
    100,
  );

  const isCompleted =
    summary.entryCount > 0 && paidPercent >= 100;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.selectedCard,
        isCompleted && styles.completedCard,
        pressed && styles.cardPressed,
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.noteIcon}>
            <Feather
              name="file-text"
              size={19}
              color={theme.pine}
            />
          </View>

          <View style={styles.titleContent}>
            <Text style={styles.title} numberOfLines={1}>
              {note.title}
            </Text>

            <Text style={styles.meta}>
              {summary.entryCount}{' '}
              {summary.entryCount === 1 ? 'entry' : 'entries'}
            </Text>
          </View>
        </View>

        {selectionMode ? (
          <View
            style={[
              styles.selectionIndicator,
              selected && styles.selectionIndicatorSelected,
            ]}
          >
            {selected && (
              <Feather
                name="check"
                size={14}
                color={theme.surface}
              />
            )}
          </View>
        ) : (
          <View style={styles.miniActions}>
            <Pressable
              style={styles.actionButton}
              onPress={(event) => {
                event.stopPropagation();
                onEdit();
              }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Edit note"
            >
              <Feather
                name="edit-2"
                size={16}
                color={theme.muted}
              />
            </Pressable>

            <Pressable
              style={styles.actionButton}
              onPress={(event) => {
                event.stopPropagation();
                onClone();
              }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Duplicate note"
            >
              <Feather
                name="copy"
                size={16}
                color={theme.muted}
              />
            </Pressable>

            <Pressable
              style={styles.deleteActionButton}
              onPress={(event) => {
                event.stopPropagation();
                onDelete();
              }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Delete note"
            >
              <Feather
                name="trash-2"
                size={16}
                color={theme.danger}
              />
            </Pressable>
          </View>
        )}
      </View>

      {/* Financial summary */}
      <View style={styles.totalSection}>
        <Text style={styles.totalLabel}>
          {summary.budgetPaise !== undefined ? 'PLANNED AMOUNT' : 'TOTAL AMOUNT'}
        </Text>

        <Text
          style={styles.total}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatCurrency(summary.totalPaise, currency.code)}
        </Text>

        {summary.budgetPaise !== undefined && summary.unallocatedPaise !== undefined && (
          <View style={styles.budgetRow}>
            <Text style={styles.budgetInText}>
              In: {formatCurrency(summary.budgetPaise, currency.code)}
            </Text>
            <View
              style={[
                styles.budgetBadge,
                summary.unallocatedPaise < 0 && styles.budgetBadgeOver,
              ]}
            >
              <Text
                style={[
                  styles.budgetBadgeText,
                  summary.unallocatedPaise < 0 && styles.budgetBadgeTextOver,
                ]}
              >
                {summary.unallocatedPaise < 0
                  ? `Over by ${formatCurrency(Math.abs(summary.unallocatedPaise), currency.code)}`
                  : `${formatCurrency(summary.unallocatedPaise, currency.code)} left`}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Paid and Pending */}
      <View style={styles.paymentRow}>
        <View style={styles.paymentItem}>
          <View style={styles.paymentLabelRow}>
            <View style={styles.paidDot} />
            <Text style={styles.label}>Paid</Text>
          </View>

          <Text style={styles.value}>
            {formatCurrency(summary.paidPaise, currency.code)}
          </Text>
        </View>

        <View style={styles.paymentDivider} />

        <View style={styles.paymentItem}>
          <View style={styles.paymentLabelRow}>
            <View style={styles.pendingDot} />
            <Text style={styles.label}>Pending</Text>
          </View>

          <Text style={styles.value}>
            {formatCurrency(summary.pendingPaise, currency.code)}
          </Text>
        </View>
      </View>

      {/* Progress */}
      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressTitle}>
            Payment progress
          </Text>

          <Text style={styles.completion}>
            {Math.round(paidPercent)}%
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressBar,
              { width: `${paidPercent}%` },
            ]}
          />
        </View>
      </View>

      {/* Completed badge */}
      {isCompleted && (
        <View style={styles.completedBadge}>
          <Feather
            name="check-circle"
            size={13}
            color={theme.paid}
          />
          <Text style={styles.completedBadgeText}>
            Fully paid
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    // Card
    card: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 16,
      marginBottom: 14,
    },
    cardPressed: {
      opacity: 0.92,
    },
    selectedCard: {
      borderColor: theme.pine,
      borderWidth: 1.5,
      backgroundColor: theme.surfaceSoft,
    },
    completedCard: {
      borderColor: theme.paid,
    },

    // Header
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 17,
      gap: 8,
    },
    titleWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minWidth: 0,
    },
    noteIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleContent: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.ink,
      letterSpacing: -0.3,
    },
    meta: {
      fontSize: 11,
      color: theme.muted,
      marginTop: 3,
    },

    // Actions
    miniActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    actionButton: {
      width: 33,
      height: 33,
      borderRadius: 11,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteActionButton: {
      width: 33,
      height: 33,
      borderRadius: 11,
      backgroundColor: theme.dangerSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // Selection
    selectionIndicator: {
      width: 23,
      height: 23,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: theme.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectionIndicatorSelected: {
      backgroundColor: theme.pine,
      borderColor: theme.pine,
    },

    // Total
    totalSection: {
      marginBottom: 17,
    },
    totalLabel: {
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.1,
      color: theme.muted,
      marginBottom: 4,
    },
    total: {
      fontSize: 29,
      fontWeight: '700',
      color: theme.ink,
      letterSpacing: -1,
      fontVariant: ['tabular-nums'],
    },
    budgetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.line,
    },
    budgetInText: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    budgetBadge: {
      backgroundColor: theme.surfaceSoft,
      borderRadius: 10,
      paddingHorizontal: 9,
      paddingVertical: 3,
    },
    budgetBadgeOver: {
      backgroundColor: theme.dangerSoft,
    },
    budgetBadgeText: {
      color: theme.pine,
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    budgetBadgeTextOver: {
      color: theme.danger,
    },

    // Payment details
    paymentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 18,
    },
    paymentItem: {
      flex: 1,
      gap: 6,
    },
    paymentLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    paidDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.paid,
    },
    pendingDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.clay,
    },
    label: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '500',
    },
    value: {
      color: theme.ink,
      fontWeight: '700',
      fontSize: 14,
      fontVariant: ['tabular-nums'],
    },
    paymentDivider: {
      width: 1,
      height: 36,
      backgroundColor: theme.line,
      marginHorizontal: 12,
    },

    // Progress
    progressSection: {
      gap: 8,
    },
    progressHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    progressTitle: {
      fontSize: 11,
      fontWeight: '500',
      color: theme.muted,
    },
    completion: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.pine,
      fontVariant: ['tabular-nums'],
    },
    progressTrack: {
      height: 7,
      backgroundColor: theme.surfaceSoft,
      borderRadius: 99,
      overflow: 'hidden',
    },
    progressBar: {
      height: '100%',
      backgroundColor: theme.paid,
      borderRadius: 99,
    },

    // Completed
    completedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      marginTop: 13,
      paddingHorizontal: 10,
      paddingVertical: 5,
      backgroundColor: theme.paidSoft,
      borderRadius: 20,
    },
    completedBadgeText: {
      color: theme.paid,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.2,
    },
  });
