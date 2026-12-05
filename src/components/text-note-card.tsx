import {
  getCardElevation,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import {
  extractNotePreview,
  formatRelativeNoteTime,
  getDisplayNoteTitle,
  normalizeTag,
} from '@/lib/text-notes';
import { TextNote } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface TextNoteCardProps {
  note: TextNote;
  onPress: () => void;
  onLongPress: () => void;
  onTogglePin: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  selected: boolean;
  selectionMode: boolean;
}

export function TextNoteCard({
  note,
  onPress,
  onLongPress,
  onTogglePin,
  onDuplicate,
  onDelete,
  selected,
  selectionMode,
}: TextNoteCardProps) {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const tint = theme.noteTints[note.colorKey ?? 'default'] ?? theme.noteTints.default;
  const title = getDisplayNoteTitle(note);
  const preview = extractNotePreview(note.content, 130);
  const timeLabel = formatRelativeNoteTime(note.updatedAt);
  const visibleTags = note.tags.slice(0, 3);
  const extraTagCount = Math.max(0, note.tags.length - visibleTags.length);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: tint.background, borderColor: tint.border },
        selected && styles.selectedCard,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={[styles.accentStrip, { backgroundColor: tint.accent }]} />

      <View style={styles.body}>
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            {note.isPinned && (
              <View style={styles.pinBadge}>
                <Feather name="bookmark" size={11} color={theme.warning} />
              </View>
            )}
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
          </View>

          {selectionMode ? (
            <View
              style={[
                styles.selectionIndicator,
                selected && styles.selectionIndicatorSelected,
              ]}
            >
              {selected && <Feather name="check" size={13} color={theme.onPrimary} />}
            </View>
          ) : (
            <View style={styles.quickActions}>
              <Pressable
                style={[styles.actionBtn, note.isPinned && styles.actionBtnPinned]}
                onPress={(e) => {
                  e.stopPropagation();
                  onTogglePin();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={note.isPinned ? 'Unpin note' : 'Pin note'}
              >
                <Feather
                  name="bookmark"
                  size={13.5}
                  color={note.isPinned ? theme.onPrimary : theme.textSecondary}
                />
              </Pressable>

              <Pressable
                style={styles.actionBtn}
                onPress={(e) => {
                  e.stopPropagation();
                  onDuplicate();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Duplicate note"
              >
                <Feather name="copy" size={13.5} color={theme.textSecondary} />
              </Pressable>

              <Pressable
                style={styles.deleteBtn}
                onPress={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Delete note"
              >
                <Feather name="trash-2" size={13.5} color={theme.error} />
              </Pressable>
            </View>
          )}
        </View>

        {preview.length > 0 ? (
          <Text style={styles.preview} numberOfLines={3}>
            {preview}
          </Text>
        ) : (
          <Text style={styles.emptyPreview}>Tap to start writing…</Text>
        )}

        {visibleTags.length > 0 && (
          <View style={styles.tagsRow}>
            {visibleTags.map((tag) => (
              <View key={tag} style={[styles.tagChip, { backgroundColor: tint.badgeBg }]}>
                <Text style={[styles.tagText, { color: tint.badgeText }]}>
                  #{normalizeTag(tag)}
                </Text>
              </View>
            ))}
            {extraTagCount > 0 && (
              <View style={[styles.tagChip, { backgroundColor: tint.badgeBg }]}>
                <Text style={[styles.tagText, { color: tint.badgeText }]}>+{extraTagCount}</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.footerRow}>
          <Text style={styles.metaText}>{timeLabel}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaText}>
            {note.wordCount} {note.wordCount === 1 ? 'word' : 'words'}
          </Text>
          {note.isPinned && (
            <>
              <Text style={styles.metaDot}>·</Text>
              <Text style={styles.pinnedLabel}>Pinned</Text>
            </>
          )}
          {note.isArchived && (
            <>
              <Text style={styles.metaDot}>·</Text>
              <Text style={styles.archivedText}>Archived</Text>
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      borderRadius: Radii.xl,
      borderWidth: 1,
      overflow: 'hidden',
      marginBottom: 12,
      ...getCardElevation(theme, 'subtle'),
    },
    selectedCard: {
      borderColor: theme.notes,
      borderWidth: 1.5,
      backgroundColor: theme.notesSoft,
    },
    cardPressed: {
      opacity: 0.92,
      transform: [{ scale: 0.992 }],
    },
    accentStrip: {
      width: 5,
    },
    body: {
      flex: 1,
      padding: 15,
      gap: 9,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    titleBlock: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      minWidth: 0,
    },
    pinBadge: {
      width: 24,
      height: 24,
      borderRadius: 8,
      backgroundColor: theme.warningSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      flex: 1,
      fontSize: 16.5,
      fontWeight: '800',
      color: theme.textPrimary,
      letterSpacing: -0.25,
    },
    quickActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    actionBtn: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionBtnPinned: {
      backgroundColor: theme.warning,
    },
    deleteBtn: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: theme.errorSoft,
      alignItems: 'center',
      justifyContent: 'center',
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
      borderColor: theme.notes,
      backgroundColor: theme.notes,
    },
    preview: {
      color: theme.textSecondary,
      fontSize: 13.5,
      lineHeight: 20,
    },
    emptyPreview: {
      color: theme.textTertiary,
      fontSize: 13,
      fontStyle: 'italic',
    },
    tagsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 2,
    },
    tagChip: {
      borderRadius: Radii.pill,
      paddingHorizontal: 9,
      paddingVertical: 3.5,
    },
    tagText: {
      fontSize: 11,
      fontWeight: '700',
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingTop: 4,
    },
    metaText: {
      color: theme.textTertiary,
      fontSize: 11.5,
      fontWeight: '600',
    },
    metaDot: {
      color: theme.textTertiary,
      fontSize: 11,
    },
    pinnedLabel: {
      color: theme.warning,
      fontSize: 11.5,
      fontWeight: '700',
    },
    archivedText: {
      color: theme.notes,
      fontSize: 11.5,
      fontWeight: '700',
    },
  });
