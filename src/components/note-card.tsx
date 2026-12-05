import { AnimatedProgressBar } from '@/components/animated-progress-bar';
import {
  getCardElevation,
  getNeonGlow,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { formatCurrency, getNoteSummary } from '@/lib/finance';
import { MoneyEntry, MoneyNote } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface NoteCardProps {
  note: MoneyNote;
  entries: MoneyEntry[];
  accentIndex?: number;
  onPress: () => void;
  onEdit: () => void;
  onClone: () => void;
  onDelete: () => void;
  onLongPress: () => void;
  selected: boolean;
  selectionMode: boolean;
}

function resolveCardAccent(
  theme: MoneyThemeColors,
  noteId: string,
  accentIndex?: number,
): { color: string; softBg: string } {
  const palette = [
    { color: theme.primaryBright, softBg: theme.primarySoft },
    { color: theme.info, softBg: theme.infoSoft },
    { color: theme.income, softBg: theme.incomeSoft },
    { color: theme.expense, softBg: theme.expenseSoft },
    { color: theme.notes, softBg: theme.notesSoft },
    { color: theme.warning, softBg: theme.warningSoft },
  ];

  if (typeof accentIndex === 'number') {
    return palette[Math.abs(accentIndex) % palette.length];
  }

  let hash = 0;
  for (let i = 0; i < noteId.length; i += 1) {
    hash = (hash * 31 + noteId.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}

export function NoteCard({
  note,
  entries,
  accentIndex,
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
  const paidPercent = Math.min(Math.max(Number(summary.paidPercent) || 0, 0), 100);
  const isCompleted = summary.entryCount > 0 && paidPercent >= 100;

  const hasCustomColor = Boolean(note.colorKey && note.colorKey !== 'default');
  const customTint = hasCustomColor && note.colorKey ? theme.noteTints[note.colorKey] : null;
  const baseAccent = resolveCardAccent(theme, note.id, accentIndex);
  const accentColor = customTint
    ? customTint.accent
    : isCompleted
      ? theme.income
      : baseAccent.color;
  const iconBg = customTint
    ? customTint.badgeBg
    : isCompleted
      ? theme.incomeSoft
      : baseAccent.softBg;
  const iconColor = customTint
    ? customTint.badgeText
    : isCompleted
      ? theme.income
      : baseAccent.color;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        customTint && { backgroundColor: customTint.background, borderColor: customTint.border },
        selected && styles.selectedCard,
        isCompleted && !selected && !customTint && styles.completedCard,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={[styles.accentStripe, { backgroundColor: accentColor }]} />

      <View style={styles.inner}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.titleWrap}>
            <View style={[styles.noteIcon, { backgroundColor: iconBg }]}>
              <Feather
                name={isCompleted ? 'check-circle' : 'layers'}
                size={18}
                color={iconColor}
              />
            </View>

            <View style={styles.titleContent}>
              <Text style={styles.title} numberOfLines={1}>
                {note.title}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.meta}>
                  {summary.entryCount} {summary.entryCount === 1 ? 'item' : 'items'}
                </Text>
                {isCompleted && (
                  <View style={styles.completedPill}>
                    <Feather name="check" size={10} color={theme.income} />
                    <Text style={styles.completedPillText}>Settled</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {selectionMode ? (
            <View
              style={[
                styles.selectionIndicator,
                selected && styles.selectionIndicatorSelected,
              ]}
            >
              {selected && <Feather name="check" size={14} color={theme.onPrimary} />}
            </View>
          ) : (
            <View style={styles.miniActions}>
              <Pressable
                style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
                onPress={(event) => {
                  event.stopPropagation();
                  onEdit();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Edit note"
              >
                <Feather name="edit-2" size={14} color={theme.textSecondary} />
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
                onPress={(event) => {
                  event.stopPropagation();
                  onClone();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Duplicate note"
              >
                <Feather name="copy" size={14} color={theme.textSecondary} />
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.deleteActionButton, pressed && styles.actionPressed]}
                onPress={(event) => {
                  event.stopPropagation();
                  onDelete();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Delete note"
              >
                <Feather name="trash-2" size={14} color={theme.error} />
              </Pressable>
            </View>
          )}
        </View>

        {/* Financial Summary */}
        <View style={styles.totalSection}>
          <Text style={styles.totalLabel}>
            {summary.budgetPaise !== undefined ? 'PLANNED OUT' : 'TOTAL TRACKED'}
          </Text>

          <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
            {formatCurrency(summary.totalPaise, currency.code)}
          </Text>

          {summary.budgetPaise !== undefined && summary.unallocatedPaise !== undefined && (
            <View style={styles.budgetRow}>
              <View style={styles.budgetInChip}>
                <Feather name="arrow-down-left" size={11} color={theme.info} />
                <Text style={styles.budgetInText}>
                  In: {formatCurrency(summary.budgetPaise, currency.code)}
                </Text>
              </View>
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

        {/* Mint Income vs Coral Expense Metric Tiles */}
        <View style={styles.paymentRow}>
          <View style={[styles.paymentTile, styles.paidTile]}>
            <View style={styles.paymentLabelRow}>
              <View style={[styles.dot, styles.paidDotGlow]} />
              <Text style={styles.paidLabel}>PAID</Text>
            </View>
            <Text style={styles.paidValue} numberOfLines={1}>
              {formatCurrency(summary.paidPaise, currency.code)}
            </Text>
          </View>

          <View style={[styles.paymentTile, styles.pendingTile]}>
            <View style={styles.paymentLabelRow}>
              <View style={[styles.dot, styles.pendingDotGlow]} />
              <Text style={styles.pendingLabel}>DUE</Text>
            </View>
            <Text style={styles.pendingValue} numberOfLines={1}>
              {formatCurrency(summary.pendingPaise, currency.code)}
            </Text>
          </View>
        </View>

        {/* Gradient Progress Bar */}
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>Settlement progress</Text>
            <Text style={[styles.completion, { color: iconColor }]}>
              {Math.round(paidPercent)}%
            </Text>
          </View>

          <AnimatedProgressBar
            percent={paidPercent}
            fillColor={isCompleted ? theme.income : accentColor}
            fillGradient={
              isCompleted ? theme.gradients.progressIncome : undefined
            }
            glow={theme.mode === 'dark'}
            height={7}
          />
        </View>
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
      marginBottom: 14,
      ...getCardElevation(theme, 'card'),
    },
    cardPressed: {
      opacity: 0.92,
      transform: [{ scale: 0.992 }],
    },
    selectedCard: {
      borderColor: theme.primary,
      borderWidth: 1.5,
      backgroundColor: theme.primarySoft,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.25)', 14) : {}),
    },
    completedCard: {
      borderColor: theme.incomeBorder,
    },
    accentStripe: {
      width: 4,
    },
    inner: {
      flex: 1,
      padding: 16,
      gap: 14,
    },

    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    titleWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      minWidth: 0,
    },
    noteIcon: {
      width: 42,
      height: 42,
      borderRadius: Radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleContent: {
      flex: 1,
      minWidth: 0,
      gap: 3,
    },
    title: {
      fontSize: 16.5,
      fontWeight: '800',
      color: theme.textPrimary,
      letterSpacing: -0.25,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    meta: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    completedPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: theme.incomeSoft,
      borderWidth: 1,
      borderColor: theme.incomeBorder,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: Radii.pill,
    },
    completedPillText: {
      color: theme.income,
      fontSize: 10.5,
      fontWeight: '700',
    },

    miniActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    actionButton: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteActionButton: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.errorSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionPressed: {
      opacity: 0.72,
    },
    selectionIndicator: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: theme.textTertiary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectionIndicatorSelected: {
      borderColor: theme.primary,
      backgroundColor: theme.primary,
    },

    totalSection: {
      gap: 4,
    },
    totalLabel: {
      color: theme.textTertiary,
      fontSize: 10.5,
      fontWeight: '700',
      letterSpacing: 0.9,
    },
    total: {
      color: theme.textPrimary,
      fontSize: 29,
      fontWeight: '800',
      letterSpacing: -0.8,
      fontVariant: ['tabular-nums'],
    },
    budgetRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
      marginTop: 4,
    },
    budgetInChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.infoSoft,
      paddingHorizontal: 8,
      paddingVertical: 3.5,
      borderRadius: Radii.pill,
    },
    budgetInText: {
      color: theme.info,
      fontSize: 11.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    budgetBadge: {
      backgroundColor: theme.incomeSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 9,
      paddingVertical: 3.5,
    },
    budgetBadgeOver: {
      backgroundColor: theme.expenseSoft,
    },
    budgetBadgeText: {
      color: theme.income,
      fontSize: 11.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    budgetBadgeTextOver: {
      color: theme.expense,
    },

    paymentRow: {
      flexDirection: 'row',
      gap: 10,
    },
    paymentTile: {
      flex: 1,
      borderRadius: Radii.md,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 3,
    },
    paidTile: {
      backgroundColor: theme.incomeSoft,
      experimental_backgroundImage: theme.gradients.incomeTint,
      borderColor: theme.incomeBorder,
    },
    pendingTile: {
      backgroundColor: theme.expenseSoft,
      experimental_backgroundImage: theme.gradients.expenseTint,
      borderColor: theme.expenseBorder,
    },
    paymentLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
    },
    paidDotGlow: {
      backgroundColor: theme.income,
      ...(theme.mode === 'dark' ? getNeonGlow(theme.income, 6) : {}),
    },
    pendingDotGlow: {
      backgroundColor: theme.expense,
      ...(theme.mode === 'dark' ? getNeonGlow(theme.expense, 6) : {}),
    },
    paidLabel: {
      color: theme.income,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    pendingLabel: {
      color: theme.expense,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    paidValue: {
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    pendingValue: {
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },

    progressSection: {
      gap: 6,
    },
    progressHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    progressTitle: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    completion: {
      fontSize: 12.5,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
  });
