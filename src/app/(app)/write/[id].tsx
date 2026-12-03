import { AnimatedModal } from '@/components/animated-modal';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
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
  { key: 'pine', label: 'Pine' },
  { key: 'sand', label: 'Sand' },
  { key: 'clay', label: 'Clay' },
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

  // Undo / redo history for body content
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
    const prevLine = lines[lines.length - 1] === '' ? lines[lines.length - 2] ?? '' : lines[lines.length - 1];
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

  const colorSwatch = (key: TextNoteColor) => {
    switch (key) {
      case 'pine':
        return theme.pine;
      case 'sand':
        return theme.sand;
      case 'clay':
        return theme.clay;
      default:
        return theme.surfaceSoft;
    }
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

  const accentColor = colorKey !== 'default' ? colorSwatch(colorKey) : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          style={({ pressed }) => [styles.topIconBtn, pressed && styles.pressed]}
          onPress={() => void handleBack()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Save and go back"
        >
          <Feather name="arrow-left" size={20} color={theme.ink} />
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
            {saveState === 'saving'
              ? 'Saving…'
              : saveState === 'saved'
                ? 'Saved'
                : 'New note'}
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
              color={isPinned ? theme.surface : theme.ink}
            />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.topIconBtn, pressed && styles.pressed]}
            onPress={() => void handleShare()}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Share note"
          >
            <Feather name="share" size={18} color={theme.ink} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.topIconBtn, pressed && styles.pressed]}
            onPress={() => setActionsModalOpen(true)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="More note options"
          >
            <Feather name="more-horizontal" size={19} color={theme.ink} />
          </Pressable>
        </View>
      </View>

      {accentColor && <View style={[styles.accentBar, { backgroundColor: accentColor }]} />}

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
            placeholder="Title"
            placeholderTextColor={theme.quiet}
            style={styles.titleInput}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => bodyInputRef.current?.focus()}
            accessibilityLabel="Note title"
          />

          {/* Live Metadata */}
          <View style={styles.metaStrip}>
            <Text style={styles.metaText}>
              {existingNote ? `Edited ${formatRelativeNoteTime(existingNote.updatedAt)}` : 'Draft'}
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
                style={styles.tagChip}
                onPress={() => handleRemoveTag(tag)}
                accessibilityLabel={`Remove tag ${tag}`}
              >
                <Text style={styles.tagChipText}>#{tag}</Text>
                <Feather name="x" size={11} color={theme.muted} />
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
                  placeholderTextColor={theme.quiet}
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
                <Feather name="hash" size={11} color={theme.pine} />
                <Text style={styles.addTagText}>Add tag</Text>
              </Pressable>
            )}
          </View>

          {/* Plain-Text Writing Canvas */}
          <TextInput
            ref={bodyInputRef}
            value={content}
            onChangeText={handleContentChange}
            onSelectionChange={(event) => setSelection(event.nativeEvent.selection)}
            selection={selection}
            placeholder="Start writing…"
            placeholderTextColor={theme.quiet}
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
              <Feather name="rotate-ccw" size={16} color={canUndo ? theme.ink : theme.quiet} />
            </Pressable>

            <Pressable
              style={[styles.toolBtn, !canRedo && styles.toolBtnDisabled]}
              onPress={handleRedo}
              disabled={!canRedo}
              accessibilityRole="button"
              accessibilityLabel="Redo"
            >
              <Feather name="rotate-cw" size={16} color={canRedo ? theme.ink : theme.quiet} />
            </Pressable>

            <View style={styles.toolDivider} />

            <Pressable
              style={styles.toolChip}
              onPress={() => insertAtCursor('• ', true)}
              accessibilityRole="button"
              accessibilityLabel="Insert bullet item"
            >
              <Feather name="list" size={14} color={theme.ink} />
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
              <Feather name="minus" size={14} color={theme.ink} />
              <Text style={styles.toolChipText}>Divider</Text>
            </Pressable>

            <Pressable
              style={styles.toolChip}
              onPress={insertTimestamp}
              accessibilityRole="button"
              accessibilityLabel="Insert timestamp"
            >
              <Feather name="clock" size={14} color={theme.ink} />
              <Text style={styles.toolChipText}>Time</Text>
            </Pressable>

            <View style={styles.toolDivider} />

            {COLOR_OPTIONS.map((option) => {
              const isSelected = colorKey === option.key;
              return (
                <Pressable
                  key={option.key}
                  style={[
                    styles.swatchBtn,
                    { backgroundColor: colorSwatch(option.key) },
                    isSelected && styles.swatchBtnActive,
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
            <Feather name="x" size={18} color={theme.muted} />
          </Pressable>
        </View>

        <View style={styles.modalList}>
          <Pressable style={styles.modalRow} onPress={() => void handleDuplicate()}>
            <Feather name="copy" size={17} color={theme.ink} />
            <Text style={styles.modalRowText}>Duplicate note</Text>
          </Pressable>

          <Pressable style={styles.modalRow} onPress={handleToggleArchive}>
            <Feather name="archive" size={17} color={theme.ink} />
            <Text style={styles.modalRowText}>
              {isArchived ? 'Restore from archive' : 'Archive note'}
            </Text>
          </Pressable>

          <Pressable style={[styles.modalRow, styles.modalRowDanger]} onPress={handleDelete}>
            <Feather name="trash-2" size={17} color={theme.danger} />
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
      backgroundColor: theme.canvas,
    },
    flex: {
      flex: 1,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.line,
    },
    topIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 11,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topIconBtnActive: {
      backgroundColor: theme.pine,
      borderColor: theme.pine,
    },
    saveBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
    },
    saveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    saveDotSaving: {
      backgroundColor: theme.clay,
    },
    saveDotSaved: {
      backgroundColor: theme.paid,
    },
    saveDotIdle: {
      backgroundColor: theme.quiet,
    },
    saveText: {
      color: theme.muted,
      fontSize: 11,
      fontWeight: '700',
    },
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    accentBar: {
      height: 4,
      width: '100%',
    },
    editorContainer: {
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 40,
      gap: 12,
    },
    titleInput: {
      color: theme.ink,
      fontFamily: 'serif',
      fontSize: 27,
      fontWeight: '700',
      letterSpacing: -0.4,
      paddingVertical: 2,
    },
    metaStrip: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
    },
    metaText: {
      color: theme.quiet,
      fontSize: 12,
      fontWeight: '600',
    },
    metaDot: {
      color: theme.quiet,
      fontSize: 12,
    },
    tagsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 7,
    },
    tagChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    tagChipText: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '600',
    },
    addTagPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.surfaceSoft,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    addTagText: {
      color: theme.pine,
      fontSize: 12,
      fontWeight: '700',
    },
    tagInputPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.pine,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 3,
      minWidth: 84,
    },
    tagHash: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '700',
    },
    tagInput: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '600',
      minWidth: 54,
      paddingVertical: 2,
    },
    bodyInput: {
      flex: 1,
      minHeight: 280,
      color: theme.ink,
      fontSize: 16,
      lineHeight: 25,
      paddingTop: 6,
    },
    utilityBar: {
      borderTopWidth: 1,
      borderTopColor: theme.line,
      backgroundColor: theme.surface,
      paddingVertical: 8,
    },
    utilityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 14,
    },
    toolBtn: {
      width: 34,
      height: 34,
      borderRadius: 9,
      backgroundColor: theme.canvas,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toolBtnDisabled: {
      opacity: 0.45,
    },
    toolDivider: {
      width: 1,
      height: 20,
      backgroundColor: theme.line,
      marginHorizontal: 2,
    },
    toolChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      height: 34,
      paddingHorizontal: 11,
      borderRadius: 9,
      backgroundColor: theme.canvas,
      borderWidth: 1,
      borderColor: theme.line,
    },
    toolChipText: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '700',
    },
    swatchBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: theme.line,
    },
    swatchBtnActive: {
      borderColor: theme.ink,
      borderWidth: 2.5,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalTitle: {
      color: theme.ink,
      fontSize: 17,
      fontWeight: '800',
    },
    modalList: {
      gap: 8,
    },
    modalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      borderRadius: 12,
      backgroundColor: theme.canvas,
      borderWidth: 1,
      borderColor: theme.line,
    },
    modalRowText: {
      color: theme.ink,
      fontSize: 15,
      fontWeight: '700',
    },
    modalRowDanger: {
      backgroundColor: theme.dangerSoft,
      borderColor: theme.danger,
    },
    modalRowDangerText: {
      color: theme.danger,
    },
    missingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      gap: 10,
    },
    missingTitle: {
      color: theme.ink,
      fontSize: 19,
      fontWeight: '800',
    },
    missingBody: {
      color: theme.muted,
      fontSize: 14,
      textAlign: 'center',
    },
    missingBtn: {
      backgroundColor: theme.pine,
      borderRadius: 12,
      paddingHorizontal: 18,
      paddingVertical: 10,
      marginTop: 6,
    },
    missingBtnText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 14,
    },
    pressed: {
      opacity: 0.85,
    },
  });
