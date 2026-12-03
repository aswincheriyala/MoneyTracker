import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import {
  extractNotePreview,
  formatRelativeNoteTime,
  getDisplayNoteTitle,
  normalizeTag,
} from '@/lib/text-notes';
import { TextNote, TextNoteColor } from '@/types/finance';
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

function getTintAccent(colorKey: TextNoteColor | undefined, theme: MoneyThemeColors): string | null {
  switch (colorKey) {
    case 'pine':
      return theme.pine;
    case 'sand':
      return theme.sand;
    case 'clay':
      return theme.clay;
    default:
      return null;
  }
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

  const title = getDisplayNoteTitle(note);
  const preview = extractNotePreview(note.content, 130);
  const timeLabel = formatRelativeNoteTime(note.updatedAt);
  const accentColor = getTintAccent(note.colorKey, theme);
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
        selected && styles.selectedCard,
        pressed && styles.cardPressed,
      ]}
    >
      {accentColor && <View style={[styles.accentStrip, { backgroundColor: accentColor }]} />}

      <View style={styles.body}>
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            {note.isPinned && (
              <View style={styles.pinBadge}>
                <Feather name="bookmark" size={11} color={theme.pine} />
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
              {selected && <Feather name="check" size={13} color={theme.surface} />}
            </View>
          ) : (
            <View style={styles.quickActions}>
              <Pressable
                style={[styles.actionBtn, note.isPinned && styles.actionBtnActive]}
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
                  size={14}
                  color={note.isPinned ? theme.surface : theme.muted}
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
                <Feather name="copy" size={14} color={theme.muted} />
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
                <Feather name="trash-2" size={14} color={theme.danger} />
              </Pressable>
            </View>
          )}
        </View>

        {preview.length > 0 ? (
          <Text style={styles.preview} numberOfLines={3}>
            {preview}
          </Text>
        ) : (
          <Text style={styles.emptyPreview}>No additional text yet</Text>
        )}

        {visibleTags.length > 0 && (
          <View style={styles.tagsRow}>
            {visibleTags.map((tag) => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagText}>#{normalizeTag(tag)}</Text>
              </View>
            ))}
            {extraTagCount > 0 && (
              <View style={styles.tagChip}>
                <Text style={styles.tagText}>+{extraTagCount}</Text>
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
      backgroundColor: theme.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.line,
      overflow: 'hidden',
      marginBottom: 12,
    },
    selectedCard: {
      borderColor: theme.pine,
      borderWidth: 1.5,
      backgroundColor: theme.surfaceSoft,
    },
    cardPressed: {
      opacity: 0.92,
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
      width: 22,
      height: 22,
      borderRadius: 7,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      flex: 1,
      color: theme.ink,
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: -0.2,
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
    actionBtnActive: {
      backgroundColor: theme.pine,
    },
    deleteBtn: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: theme.dangerSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectionIndicator: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: theme.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectionIndicatorSelected: {
      backgroundColor: theme.pine,
      borderColor: theme.pine,
    },
    preview: {
      color: theme.muted,
      fontSize: 14,
      lineHeight: 20,
    },
    emptyPreview: {
      color: theme.quiet,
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
      backgroundColor: theme.surfaceSoft,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    tagText: {
      color: theme.ink,
      fontSize: 11,
      fontWeight: '600',
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 2,
    },
    metaText: {
      color: theme.quiet,
      fontSize: 11,
      fontWeight: '600',
    },
    metaDot: {
      color: theme.quiet,
      fontSize: 11,
    },
    archivedText: {
      color: theme.clay,
      fontSize: 11,
      fontWeight: '700',
    },
  });
