import { AnimatedModal } from '@/components/animated-modal';
import {
  getCardElevation,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import {
  countWords,
  estimateReadMinutes,
  formatRelativeNoteTime,
  formatTextNoteForShare,
  normalizeTag,
} from '@/lib/text-notes';
import { TextNoteColor } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const COLOR_OPTIONS: { key: TextNoteColor; label: string }[] = [
  { key: 'default', label: 'Paper' },
  { key: 'lavender', label: 'Lavender' },
  { key: 'pine', label: 'Mint' },
  { key: 'sky', label: 'Sky' },
  { key: 'sand', label: 'Amber' },
  { key: 'clay', label: 'Coral' },
];

type SelectionRange = { start: number; end: number };

export default function WriteNoteScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    user,
    textNotes,
    createTextNote,
    updateTextNote,
    deleteTextNote,
    cloneTextNote,
  } = useAppData();

  const existingNote = useMemo(
    () => (id && id !== 'new' ? textNotes.find((n) => n.id === id) : undefined),
    [id, textNotes],
  );

  const [createdNoteId, setCreatedNoteId] = useState<string | null>(
    id && id !== 'new' ? id : null,
  );
  const [title, setTitle] = useState(existingNote?.title ?? '');
  const [content, setContent] = useState(existingNote?.content ?? '');
  const [tags, setTags] = useState<string[]>(existingNote?.tags ?? []);
  const [isPinned, setIsPinned] = useState(existingNote?.isPinned ?? false);
  const [isArchived, setIsArchived] = useState(existingNote?.isArchived ?? false);
  const [colorKey, setColorKey] = useState<TextNoteColor>(existingNote?.colorKey ?? 'default');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>(
    existingNote ? 'saved' : 'idle',
  );
  const [isAddingTag, setAddingTag] = useState(false);
  const [draftTag, setDraftTag] = useState('');
  const [actionsModalOpen, setActionsModalOpen] = useState(false);
  const [selection, setSelection] = useState<SelectionRange>({
    start: (existingNote?.content ?? '').length,
    end: (existingNote?.content ?? '').length,
  });

  const [history, setHistory] = useState<string[]>([existingNote?.content ?? '']);
  const [historyIndex, setHistoryIndex] = useState(0);

  const bodyInputRef = useRef<TextInput>(null);
  const titleInputRef = useRef<TextInput>(null);
  const tagInputRef = useRef<TextInput>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const creatingPromiseRef = useRef<Promise<string | null> | null>(null);
  const isDeletedRef = useRef(false);

  const latestRef = useRef({
    createdNoteId,
    title,
    content,
    tags,
    isPinned,
    isArchived,
    colorKey,
    dirty: false,
  });

  useEffect(() => {
    latestRef.current.createdNoteId = createdNoteId;
    latestRef.current.title = title;
    latestRef.current.content = content;
    latestRef.current.tags = tags;
    latestRef.current.isPinned = isPinned;
    latestRef.current.isArchived = isArchived;
    latestRef.current.colorKey = colorKey;
  }, [colorKey, content, createdNoteId, isArchived, isPinned, tags, title]);

  const wordCount = useMemo(() => countWords(content), [content]);
  const readMinutes = useMemo(() => estimateReadMinutes(wordCount), [wordCount]);
  const charCount = content.length;
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const activeTint = theme.noteTints[colorKey] ?? theme.noteTints.default;

  const flushSave = useCallback(async () => {
    if (isDeletedRef.current) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const snap = latestRef.current;
    const hasMeaningfulContent =
      snap.title.trim().length > 0 ||
      snap.content.trim().length > 0 ||
      snap.tags.length > 0;

    if (!snap.createdNoteId && !hasMeaningfulContent) {
      latestRef.current.dirty = false;
      setSaveState('idle');
      return;
    }

    if (!snap.dirty && snap.createdNoteId) {
      return;
    }

    latestRef.current.dirty = false;
    setSaveState('saving');

    try {
      if (!snap.createdNoteId) {
        if (!creatingPromiseRef.current) {
          creatingPromiseRef.current = createTextNote({
            title: snap.title,
            content: snap.content,
            tags: snap.tags,
            isPinned: snap.isPinned,
            colorKey: snap.colorKey,
          }).then((created) => {
            latestRef.current.createdNoteId = created.id;
            setCreatedNoteId(created.id);
            return created.id;
          });
        }
        const resolvedId = await creatingPromiseRef.current;
        creatingPromiseRef.current = null;
        if (resolvedId && latestRef.current.dirty) {
          const followUp = latestRef.current;
          latestRef.current.dirty = false;
          await updateTextNote(resolvedId, {
            title: followUp.title,
            content: followUp.content,
            tags: followUp.tags,
            isPinned: followUp.isPinned,
            isArchived: followUp.isArchived,
            colorKey: followUp.colorKey,
          });
        }
      } else {
        await updateTextNote(snap.createdNoteId, {
          title: snap.title,
          content: snap.content,
          tags: snap.tags,
          isPinned: snap.isPinned,
          isArchived: snap.isArchived,
          colorKey: snap.colorKey,
        });
      }
      setSaveState('saved');
    } catch (error) {
      console.warn('Auto-save failed', error);
      latestRef.current.dirty = true;
    }
  }, [createTextNote, updateTextNote]);

  const scheduleAutoSave = useCallback(() => {
    latestRef.current.dirty = true;
    setSaveState('saving');
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      void flushSave();
    }, 450);
  }, [flushSave]);

  useEffect(() => {
    if (id === 'new') {
      const focusTimer = setTimeout(() => titleInputRef.current?.focus(), 120);
      return () => clearTimeout(focusTimer);
    }
  }, [id]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        void flushSave();
      }
    });
    return () => {
      subscription.remove();
      void flushSave();
    };
  }, [flushSave]);

  const handleTitleChange = (nextTitle: string) => {
    latestRef.current.title = nextTitle;
    setTitle(nextTitle);
    scheduleAutoSave();
  };

  const pushHistory = useCallback(
    (nextText: string) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        if (sliced[sliced.length - 1] === nextText) return sliced;
        const capped = sliced.length >= 60 ? sliced.slice(sliced.length - 59) : sliced;
        const updated = [...capped, nextText];
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex],
  );

  const handleContentChange = (nextContent: string) => {
    latestRef.current.content = nextContent;
    setContent(nextContent);
    pushHistory(nextContent);
    scheduleAutoSave();
  };

  const handleUndo = () => {
    if (!canUndo) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    const restored = history[nextIdx];
    latestRef.current.content = restored;
    setContent(restored);
    scheduleAutoSave();
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    const restored = history[nextIdx];
    latestRef.current.content = restored;
    setContent(restored);
    scheduleAutoSave();
  };

  const insertAtCursor = (snippet: string, prependNewlineIfNeeded = false) => {
    const start = Math.max(0, Math.min(selection.start, content.length));
    const end = Math.max(start, Math.min(selection.end, content.length));
    const before = content.slice(0, start);
    const after = content.slice(end);
    const prefix =
      prependNewlineIfNeeded && before.length > 0 && !before.endsWith('\n') ? '\n' : '';
    const nextText = `${before}${prefix}${snippet}${after}`;
    const nextCursor = start + prefix.length + snippet.length;
    latestRef.current.content = nextText;
    setContent(nextText);
    setSelection({ start: nextCursor, end: nextCursor });
    pushHistory(nextText);
    scheduleAutoSave();
    bodyInputRef.current?.focus();
  };

  const insertNumberedItem = () => {
    const start = Math.max(0, Math.min(selection.start, content.length));
    const before = content.slice(0, start);
    const lines = before.split('\n');
    const prevLine =
      lines[lines.length - 1] === '' ? lines[lines.length - 2] ?? '' : lines[lines.length - 1];
    const match = prevLine.match(/^\s*(\d+)\.\s/);
    const nextNumber = match ? Number(match[1]) + 1 : 1;
    insertAtCursor(`${nextNumber}. `, true);
  };

  const insertTimestamp = () => {
    const timeStr = new Date().toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    insertAtCursor(`${timeStr} — `, true);
  };

  const handleAddTag = () => {
    const normalized = normalizeTag(draftTag);
    if (!normalized) {
      setDraftTag('');
      setAddingTag(false);
      return;
    }
    if (!tags.includes(normalized)) {
      const nextTags = [...tags, normalized];
      latestRef.current.tags = nextTags;
      setTags(nextTags);
      scheduleAutoSave();
    }
    setDraftTag('');
    setAddingTag(false);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const nextTags = tags.filter((item) => item !== tagToRemove);
    latestRef.current.tags = nextTags;
    setTags(nextTags);
    scheduleAutoSave();
  };

  const handleTogglePin = () => {
    const nextPinned = !isPinned;
    latestRef.current.isPinned = nextPinned;
    setIsPinned(nextPinned);
    scheduleAutoSave();
  };

  const handleToggleArchive = () => {
    const nextArchived = !isArchived;
    latestRef.current.isArchived = nextArchived;
    setIsArchived(nextArchived);
    scheduleAutoSave();
    setActionsModalOpen(false);
  };

  const handleSelectColor = (nextColor: TextNoteColor) => {
    latestRef.current.colorKey = nextColor;
    setColorKey(nextColor);
    scheduleAutoSave();
  };

  const handleBack = async () => {
    await flushSave();
    router.back();
  };

  const handleShare = async () => {
    const shareText = formatTextNoteForShare({
      id: createdNoteId ?? 'draft',
      userId: user?.id ?? '',
      title,
      content,
      contentFormat: 'plain',
      tags,
      isPinned,
      isArchived,
      colorKey,
      wordCount,
      createdAt: existingNote?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    try {
      await Share.share({
        title: title.trim() || 'Note',
        message: shareText,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      Alert.alert('Unable to share', error instanceof Error ? error.message : 'Unknown error');
    }
  };

  const handleDuplicate = async () => {
    setActionsModalOpen(false);
    await flushSave();
    const targetId = latestRef.current.createdNoteId;
    if (!targetId) return;
    try {
      const copy = await cloneTextNote(targetId);
      router.replace({ pathname: '/(app)/write/[id]', params: { id: copy.id } });
    } catch (error) {
      Alert.alert('Duplicate failed', error instanceof Error ? error.message : 'Unknown error');
    }
  };

  const handleDelete = () => {
    setActionsModalOpen(false);
    Alert.alert('Delete note?', 'This note will be permanently deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          isDeletedRef.current = true;
          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          const targetId = latestRef.current.createdNoteId;
          if (targetId) {
            try {
              await deleteTextNote(targetId);
            } catch (error) {
              Alert.alert('Delete failed', error instanceof Error ? error.message : 'Unknown error');
              isDeletedRef.current = false;
              return;
            }
          }
          router.back();
        },
      },
    ]);
  };

  if (id !== 'new' && !existingNote && !createdNoteId) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.missingWrap}>
          <Text style={styles.missingTitle}>Note not found</Text>
          <Text style={styles.missingBody}>This note may have been deleted or synced out.</Text>
          <Pressable style={styles.missingBtn} onPress={() => router.back()}>
            <Text style={styles.missingBtnText}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.screen,
        colorKey !== 'default' && { backgroundColor: activeTint.background },
      ]}
      edges={['top', 'bottom']}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          style={({ pressed }) => [styles.topIconBtn, pressed && styles.pressed]}
          onPress={() => void handleBack()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Save and go back"
        >
          <Feather name="arrow-left" size={20} color={theme.textPrimary} />
        </Pressable>

        <View style={styles.saveBadge}>
          <View
            style={[
              styles.saveDot,
              saveState === 'saving'
                ? styles.saveDotSaving
                : saveState === 'saved'
                  ? styles.saveDotSaved
                  : styles.saveDotIdle,
            ]}
          />
          <Text style={styles.saveText}>
            {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : 'Draft'}
          </Text>
        </View>

        <View style={styles.topActions}>
          <Pressable
            style={({ pressed }) => [
              styles.topIconBtn,
              isPinned && styles.topIconBtnActive,
              pressed && styles.pressed,
            ]}
            onPress={handleTogglePin}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={isPinned ? 'Unpin note' : 'Pin note'}
          >
            <Feather
              name="bookmark"
              size={18}
              color={isPinned ? theme.onPrimary : theme.textPrimary}
            />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.topIconBtn, pressed && styles.pressed]}
            onPress={() => void handleShare()}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Share note"
          >
            <Feather name="share-2" size={17} color={theme.textPrimary} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.topIconBtn, pressed && styles.pressed]}
            onPress={() => setActionsModalOpen(true)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="More note options"
          >
            <Feather name="more-horizontal" size={19} color={theme.textPrimary} />
          </Pressable>
        </View>
      </View>

      {colorKey !== 'default' && (
        <View style={[styles.accentBar, { backgroundColor: activeTint.accent }]} />
      )}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.editorContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Note Title */}
          <TextInput
            ref={titleInputRef}
            value={title}
            onChangeText={handleTitleChange}
            placeholder="Note title…"
            placeholderTextColor={theme.textTertiary}
            style={styles.titleInput}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => bodyInputRef.current?.focus()}
            accessibilityLabel="Note title"
          />

          {/* Live Metadata */}
          <View style={styles.metaStrip}>
            <Text style={styles.metaText}>
              {existingNote ? `Edited ${formatRelativeNoteTime(existingNote.updatedAt)}` : 'New draft'}
            </Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.metaText}>
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.metaText}>{charCount} chars</Text>
            {readMinutes > 0 && (
              <>
                <Text style={styles.metaDot}>·</Text>
                <Text style={styles.metaText}>{readMinutes} min read</Text>
              </>
            )}
          </View>

          {/* Tags Strip */}
          <View style={styles.tagsWrap}>
            {tags.map((tag) => (
              <Pressable
                key={tag}
                style={[styles.tagChip, { backgroundColor: activeTint.badgeBg }]}
                onPress={() => handleRemoveTag(tag)}
                accessibilityLabel={`Remove tag ${tag}`}
              >
                <Text style={[styles.tagChipText, { color: activeTint.badgeText }]}>#{tag}</Text>
                <Feather name="x" size={11} color={activeTint.badgeText} />
              </Pressable>
            ))}

            {isAddingTag ? (
              <View style={styles.tagInputPill}>
                <Text style={styles.tagHash}>#</Text>
                <TextInput
                  ref={tagInputRef}
                  value={draftTag}
                  onChangeText={setDraftTag}
                  placeholder="tag"
                  placeholderTextColor={theme.textTertiary}
                  style={styles.tagInput}
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleAddTag}
                  onBlur={handleAddTag}
                />
              </View>
            ) : (
              <Pressable
                style={({ pressed }) => [styles.addTagPill, pressed && styles.pressed]}
                onPress={() => setAddingTag(true)}
                accessibilityRole="button"
                accessibilityLabel="Add tag"
              >
                <Feather name="hash" size={11} color={theme.notes} />
                <Text style={styles.addTagText}>Add tag</Text>
              </Pressable>
            )}
          </View>

          {/* Visible Background Color Choice Row */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={styles.inlineColorRow}
          >
            {COLOR_OPTIONS.map((option) => {
              const isSelected = colorKey === option.key;
              const swatchTint = theme.noteTints[option.key];
              return (
                <Pressable
                  key={option.key}
                  style={[
                    styles.inlineColorChip,
                    {
                      backgroundColor: swatchTint.background,
                      borderColor: isSelected ? swatchTint.accent : theme.divider,
                    },
                  ]}
                  onPress={() => handleSelectColor(option.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={`${option.label} background color`}
                >
                  <View
                    style={[
                      styles.inlineColorDot,
                      {
                        backgroundColor:
                          option.key === 'default' ? theme.textTertiary : swatchTint.accent,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.inlineColorText,
                      isSelected && { color: theme.textPrimary, fontWeight: '800' },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Plain-Text Writing Canvas */}
          <TextInput
            ref={bodyInputRef}
            value={content}
            onChangeText={handleContentChange}
            onSelectionChange={(event) => setSelection(event.nativeEvent.selection)}
            selection={selection}
            placeholder="Start writing…"
            placeholderTextColor={theme.textTertiary}
            style={styles.bodyInput}
            multiline
            textAlignVertical="top"
            scrollEnabled={false}
            accessibilityLabel="Note content"
          />
        </ScrollView>

        {/* Bottom Writing Utility Bar */}
        <View style={styles.utilityBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={styles.utilityRow}
          >
            <Pressable
              style={[styles.toolBtn, !canUndo && styles.toolBtnDisabled]}
              onPress={handleUndo}
              disabled={!canUndo}
              accessibilityRole="button"
              accessibilityLabel="Undo"
            >
              <Feather
                name="rotate-ccw"
                size={16}
                color={canUndo ? theme.textPrimary : theme.textTertiary}
              />
            </Pressable>

            <Pressable
              style={[styles.toolBtn, !canRedo && styles.toolBtnDisabled]}
              onPress={handleRedo}
              disabled={!canRedo}
              accessibilityRole="button"
              accessibilityLabel="Redo"
            >
              <Feather
                name="rotate-cw"
                size={16}
                color={canRedo ? theme.textPrimary : theme.textTertiary}
              />
            </Pressable>

            <View style={styles.toolDivider} />

            <Pressable
              style={styles.toolChip}
              onPress={() => insertAtCursor('• ', true)}
              accessibilityRole="button"
              accessibilityLabel="Insert bullet item"
            >
              <Feather name="list" size={14} color={theme.notes} />
              <Text style={styles.toolChipText}>Bullet</Text>
            </Pressable>

            <Pressable
              style={styles.toolChip}
              onPress={insertNumberedItem}
              accessibilityRole="button"
              accessibilityLabel="Insert numbered item"
            >
              <Text style={styles.toolChipText}>1. Step</Text>
            </Pressable>

            <Pressable
              style={styles.toolChip}
              onPress={() => insertAtCursor('\n───\n')}
              accessibilityRole="button"
              accessibilityLabel="Insert divider line"
            >
              <Feather name="minus" size={14} color={theme.textSecondary} />
              <Text style={styles.toolChipText}>Divider</Text>
            </Pressable>

            <Pressable
              style={styles.toolChip}
              onPress={insertTimestamp}
              accessibilityRole="button"
              accessibilityLabel="Insert timestamp"
            >
              <Feather name="clock" size={14} color={theme.info} />
              <Text style={styles.toolChipText}>Time</Text>
            </Pressable>

            <View style={styles.toolDivider} />

            {COLOR_OPTIONS.map((option) => {
              const isSelected = colorKey === option.key;
              const swatchTint = theme.noteTints[option.key];
              const swatchColor = option.key === 'default' ? theme.surfaceSoft : swatchTint.accent;
              return (
                <Pressable
                  key={option.key}
                  style={[
                    styles.swatchBtn,
                    { backgroundColor: swatchColor },
                    isSelected && [styles.swatchBtnActive, { borderColor: theme.textPrimary }],
                  ]}
                  onPress={() => handleSelectColor(option.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={`${option.label} tint`}
                />
              );
            })}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      {/* More Actions Modal */}
      <AnimatedModal visible={actionsModalOpen} onClose={() => setActionsModalOpen(false)}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Note options</Text>
          <Pressable onPress={() => setActionsModalOpen(false)} hitSlop={8}>
            <Feather name="x" size={18} color={theme.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.modalList}>
          <Pressable style={styles.modalRow} onPress={() => void handleDuplicate()}>
            <View style={[styles.modalIcon, { backgroundColor: theme.primarySoft }]}>
              <Feather name="copy" size={15} color={theme.primaryText} />
            </View>
            <Text style={styles.modalRowText}>Duplicate note</Text>
          </Pressable>

          <Pressable style={styles.modalRow} onPress={handleToggleArchive}>
            <View style={[styles.modalIcon, { backgroundColor: theme.notesSoft }]}>
              <Feather name="archive" size={15} color={theme.notes} />
            </View>
            <Text style={styles.modalRowText}>
              {isArchived ? 'Restore from archive' : 'Archive note'}
            </Text>
          </Pressable>

          <Pressable style={[styles.modalRow, styles.modalRowDanger]} onPress={handleDelete}>
            <View style={[styles.modalIcon, { backgroundColor: theme.errorSoft }]}>
              <Feather name="trash-2" size={15} color={theme.error} />
            </View>
            <Text style={[styles.modalRowText, styles.modalRowDangerText]}>Delete note</Text>
          </Pressable>
        </View>
      </AnimatedModal>
    </SafeAreaView>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },
    flex: {
      flex: 1,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 10,
    },
    topIconBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.divider,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topIconBtnActive: {
      backgroundColor: theme.warning,
      borderColor: theme.warning,
    },
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    saveBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 11,
      paddingVertical: 5.5,
    },
    saveDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
    },
    saveDotIdle: {
      backgroundColor: theme.textTertiary,
    },
    saveDotSaving: {
      backgroundColor: theme.warning,
    },
    saveDotSaved: {
      backgroundColor: theme.incomeBright,
    },
    saveText: {
      color: theme.textSecondary,
      fontSize: 11.5,
      fontWeight: '700',
    },
    accentBar: {
      height: 3.5,
      width: '100%',
    },

    editorContainer: {
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 32,
      gap: 12,
    },
    titleInput: {
      color: theme.textPrimary,
      fontSize: 27,
      fontWeight: '800',
      letterSpacing: -0.6,
      paddingVertical: 4,
    },
    metaStrip: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
    },
    metaText: {
      color: theme.textTertiary,
      fontSize: 12,
      fontWeight: '600',
    },
    metaDot: {
      color: theme.textTertiary,
      fontSize: 11,
    },

    tagsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 7,
      paddingVertical: 2,
    },
    tagChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    tagChipText: {
      fontSize: 12,
      fontWeight: '700',
    },
    tagInputPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 1,
      borderColor: theme.notes,
      paddingHorizontal: 10,
      paddingVertical: 4,
      minWidth: 90,
    },
    tagHash: {
      color: theme.notes,
      fontWeight: '800',
      fontSize: 12,
    },
    tagInput: {
      color: theme.textPrimary,
      fontSize: 12,
      paddingVertical: 0,
      minWidth: 64,
    },
    addTagPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.notesSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    addTagText: {
      color: theme.notes,
      fontSize: 12,
      fontWeight: '700',
    },
    inlineColorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingVertical: 2,
    },
    inlineColorChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderRadius: Radii.pill,
      borderWidth: 1.5,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    inlineColorDot: {
      width: 8.5,
      height: 8.5,
      borderRadius: 4.5,
    },
    inlineColorText: {
      color: theme.textSecondary,
      fontSize: 11.5,
      fontWeight: '600',
    },

    bodyInput: {
      color: theme.textPrimary,
      fontSize: 16.5,
      lineHeight: 26,
      minHeight: 280,
      paddingTop: 6,
    },

    /* Bottom Utility Bar */
    utilityBar: {
      backgroundColor: theme.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.divider,
      paddingVertical: 9,
      ...getCardElevation(theme, 'subtle'),
    },
    utilityRow: {
      paddingHorizontal: 14,
      alignItems: 'center',
      gap: 8,
    },
    toolBtn: {
      width: 35,
      height: 35,
      borderRadius: 10,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toolBtnDisabled: {
      opacity: 0.45,
    },
    toolDivider: {
      width: 1,
      height: 20,
      backgroundColor: theme.divider,
      marginHorizontal: 2,
    },
    toolChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.surfaceSoft,
      borderRadius: Radii.sm,
      paddingHorizontal: 10,
      height: 35,
    },
    toolChipText: {
      color: theme.textPrimary,
      fontSize: 12.5,
      fontWeight: '700',
    },
    swatchBtn: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 1.5,
      borderColor: theme.divider,
    },
    swatchBtnActive: {
      borderWidth: 2.5,
      transform: [{ scale: 1.1 }],
    },

    /* Missing / Modal */
    missingWrap: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
      gap: 12,
    },
    missingTitle: {
      color: theme.textPrimary,
      fontSize: 20,
      fontWeight: '800',
    },
    missingBody: {
      color: theme.textSecondary,
      fontSize: 14,
      textAlign: 'center',
      maxWidth: 280,
    },
    missingBtn: {
      marginTop: 4,
      backgroundColor: theme.notes,
      borderRadius: Radii.md,
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    missingBtnText: {
      color: theme.onPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 4,
    },
    modalTitle: {
      color: theme.textPrimary,
      fontSize: 18,
      fontWeight: '800',
    },
    modalList: {
      gap: 8,
    },
    modalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: theme.surfaceSoft,
      borderRadius: Radii.md,
      paddingHorizontal: 13,
      paddingVertical: 12,
    },
    modalRowDanger: {
      backgroundColor: theme.errorSoft,
    },
    modalIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalRowText: {
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    modalRowDangerText: {
      color: theme.error,
    },
    pressed: {
      opacity: 0.78,
    },
  });
