import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import {
  emptyLocalData,
  LocalData,
  makeUuid as makeId,
  mergeGuestDataIntoAccount,
  PendingChange,
} from '@/lib/guest-migration';
import { signInWithGoogle, signOutUser, supabase } from '@/lib/supabase';
import {
  buildSyncBatch,
  getSyncRetryDelayMs,
  reconcileRemoteWithPending,
} from '@/lib/sync-helpers';
import { countWords, getDisplayNoteTitle, normalizeTag } from '@/lib/text-notes';
import { AppUser, EntryStatus, MoneyEntry, MoneyNote, TextNote, TextNoteColor } from '@/types/finance';

const STORAGE_KEY = 'moneytracker:data:v2';
const LEGACY_STORAGE_KEY = 'moneytracker:data:v1';
const GUEST_MODE_KEY = 'moneytracker:guest-mode:v1';
const UPI_LABELS_KEY = 'moneytracker:upi-labels:v1';
const AUTO_SYNC_DEBOUNCE_MS = 2500;
const FOREGROUND_SYNC_STALE_MS = 60_000;
export const GUEST_USER_ID = 'guest';

const GUEST_USER: AppUser = {
  id: GUEST_USER_ID,
  email: '',
  displayName: 'Guest',
  isGuest: true,
};

type SupabaseNote = {
  id: string;
  user_id: string;
  title: string;
  budget_paise?: number | string | null;
  color_key?: string | null;
  created_at: string;
  updated_at: string;
};

function normalizeNoteColor(raw?: string | null): TextNoteColor {
  return raw === 'pine' ||
    raw === 'sand' ||
    raw === 'clay' ||
    raw === 'lavender' ||
    raw === 'sky'
    ? raw
    : 'default';
}

type SupabaseEntry = {
  id: string;
  user_id: string;
  note_id: string;
  title: string;
  amount_paise: number | string;
  recipient_upi_id: string | null;
  status: EntryStatus;
  paid_at: string | null;
  payment_reference: string | null;
  created_at: string;
  updated_at: string;
};

type SupabaseTextNote = {
  id: string;
  user_id: string;
  title: string;
  content: string;
  content_format?: string | null;
  tags?: string[] | null;
  is_pinned?: boolean | null;
  is_archived?: boolean | null;
  color_key?: string | null;
  word_count?: number | null;
  created_at: string;
  updated_at: string;
};

function isMissingTextNotesTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    Boolean(error.message?.includes('text_notes'))
  );
}

function textNoteToSupabase(note: TextNote) {
  return {
    id: note.id,
    user_id: note.userId,
    title: note.title,
    content: note.content,
    content_format: note.contentFormat,
    tags: note.tags,
    is_pinned: note.isPinned,
    is_archived: note.isArchived,
    color_key: note.colorKey ?? null,
    word_count: note.wordCount,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
  };
}

function noteToSupabase(
  note: MoneyNote,
  includeBudget = true,
  includeColor = true,
) {
  return {
    id: note.id,
    user_id: note.userId,
    title: note.title,
    ...(includeBudget ? { budget_paise: note.budgetPaise ?? null } : {}),
    ...(includeColor ? { color_key: note.colorKey ?? null } : {}),
    created_at: note.createdAt,
    updated_at: note.updatedAt,
  };
}

function entryToSupabase(entry: MoneyEntry) {
  return {
    id: entry.id,
    user_id: entry.userId,
    note_id: entry.noteId,
    title: entry.title,
    amount_paise: entry.amountPaise,
    recipient_upi_id: entry.recipientUpiId ?? null,
    status: entry.status,
    paid_at: entry.paidAt ?? null,
    payment_reference: entry.paymentReference ?? null,
    created_at: entry.createdAt,
    updated_at: entry.updatedAt,
  };
}

function accountStorageKey(userId: string): string {
  return `${STORAGE_KEY}:${userId}`;
}

function upiLabelsStorageKey(userId: string): string {
  return `${UPI_LABELS_KEY}:${userId}`;
}

function parseUpiLabels(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.trim()) {
        clean[key.toLowerCase()] = value.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

async function readRemoteData(
  userId: string,
  fallbackTextNotes: TextNote[] = [],
): Promise<{
  notes: MoneyNote[];
  entries: MoneyEntry[];
  textNotes: TextNote[];
  textNotesAvailable: boolean;
}> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data: noteData, error: noteError } = await supabase
    .from('money_notes')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (noteError) throw noteError;

  const { data: entryData, error: entryError } = await supabase
    .from('money_entries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (entryError) throw entryError;

  let textNotes = fallbackTextNotes;
  let textNotesAvailable = true;
  const { data: textNoteData, error: textNoteError } = await supabase
    .from('text_notes')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (textNoteError) {
    if (isMissingTextNotesTable(textNoteError)) {
      textNotesAvailable = false;
    } else {
      throw textNoteError;
    }
  } else {
    textNotes = (textNoteData ?? []).map(mapSupabaseTextNote);
  }

  return {
    notes: (noteData ?? []).map(mapSupabaseNote),
    entries: (entryData ?? []).map(mapSupabaseEntry),
    textNotes,
    textNotesAvailable,
  };
}

async function syncLocalData(
  userId: string,
  localData: LocalData,
): Promise<{
  notes: MoneyNote[];
  entries: MoneyEntry[];
  textNotes: TextNote[];
  textNotesSynced: boolean;
}> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const fallbackTextNotes = localData.textNotes ?? [];
  const remoteData = await readRemoteData(userId, fallbackTextNotes);
  const {
    notesToUpsert,
    entriesToUpsert,
    textNotesToUpsert,
    entryIdsToDelete,
    noteIdsToDelete,
    textNoteIdsToDelete,
  } = buildSyncBatch(
    localData.changes,
    remoteData.notes,
    remoteData.entries,
    remoteData.textNotes,
  );

  const hasMoneyOps =
    notesToUpsert.length > 0 ||
    entriesToUpsert.length > 0 ||
    entryIdsToDelete.length > 0 ||
    noteIdsToDelete.length > 0;
  const hasTextOps =
    remoteData.textNotesAvailable &&
    (textNotesToUpsert.length > 0 || textNoteIdsToDelete.length > 0);

  if (!hasMoneyOps && !hasTextOps) {
    return {
      notes: remoteData.notes,
      entries: remoteData.entries,
      textNotes: remoteData.textNotes,
      textNotesSynced: remoteData.textNotesAvailable,
    };
  }

  if (notesToUpsert.length > 0) {
    const attemptUpsert = (includeBudget: boolean, includeColor: boolean) =>
      supabase!
        .from('money_notes')
        .upsert(notesToUpsert.map((note) => noteToSupabase(note, includeBudget, includeColor)));

    let { error } = await attemptUpsert(true, true);
    if (error) {
      const isMissingBudgetColumn =
        error.code === 'PGRST204' || error.message?.includes('budget_paise');
      const isMissingColorColumn =
        error.code === 'PGRST204' || error.message?.includes('color_key');

      if (isMissingColorColumn && !isMissingBudgetColumn) {
        ({ error } = await attemptUpsert(true, false));
      } else if (isMissingBudgetColumn || isMissingColorColumn) {
        ({ error } = await attemptUpsert(!isMissingBudgetColumn, !isMissingColorColumn));
        if (error) {
          ({ error } = await attemptUpsert(false, false));
        }
      }
      if (error) throw error;
    }
  }
  if (entriesToUpsert.length > 0) {
    const { error } = await supabase
      .from('money_entries')
      .upsert(entriesToUpsert.map(entryToSupabase));
    if (error) throw error;
  }
  if (entryIdsToDelete.length > 0) {
    const { error } = await supabase
      .from('money_entries')
      .delete()
      .in('id', entryIdsToDelete)
      .eq('user_id', userId);
    if (error) throw error;
  }
  if (noteIdsToDelete.length > 0) {
    const { error } = await supabase
      .from('money_notes')
      .delete()
      .in('id', noteIdsToDelete)
      .eq('user_id', userId);
    if (error) throw error;
  }

  let textNotesSynced = remoteData.textNotesAvailable;
  if (remoteData.textNotesAvailable) {
    if (textNotesToUpsert.length > 0) {
      const { error } = await supabase
        .from('text_notes')
        .upsert(textNotesToUpsert.map(textNoteToSupabase));
      if (error) {
        if (isMissingTextNotesTable(error)) {
          textNotesSynced = false;
        } else {
          throw error;
        }
      }
    }
    if (textNotesSynced && textNoteIdsToDelete.length > 0) {
      const { error } = await supabase
        .from('text_notes')
        .delete()
        .in('id', textNoteIdsToDelete)
        .eq('user_id', userId);
      if (error) {
        if (isMissingTextNotesTable(error)) {
          textNotesSynced = false;
        } else {
          throw error;
        }
      }
    }
  }

  const latest = await readRemoteData(userId, fallbackTextNotes);
  const localColorMap = new Map<string, TextNoteColor>();
  for (const localNote of localData.notes) {
    if (localNote.colorKey && localNote.colorKey !== 'default') {
      localColorMap.set(localNote.id, localNote.colorKey);
    }
  }
  const mergedNotes = latest.notes.map((note) => {
    if (note.colorKey && note.colorKey !== 'default') return note;
    const localColor = localColorMap.get(note.id);
    return localColor ? { ...note, colorKey: localColor } : note;
  });
  return {
    notes: mergedNotes,
    entries: latest.entries,
    textNotes: textNotesSynced ? latest.textNotes : fallbackTextNotes,
    textNotesSynced: textNotesSynced && latest.textNotesAvailable,
  };
}

function mapSupabaseNote(note: SupabaseNote): MoneyNote {
  const colorKey = note.color_key ? normalizeNoteColor(note.color_key) : undefined;
  return {
    id: note.id,
    userId: note.user_id,
    title: note.title,
    budgetPaise: note.budget_paise != null ? Number(note.budget_paise) : undefined,
    colorKey,
    createdAt: note.created_at,
    updatedAt: note.updated_at,
  };
}

function mapSupabaseEntry(entry: SupabaseEntry): MoneyEntry {
  return {
    id: entry.id,
    userId: entry.user_id,
    noteId: entry.note_id,
    title: entry.title,
    amountPaise: Number(entry.amount_paise),
    recipientUpiId: entry.recipient_upi_id ?? undefined,
    status: entry.status,
    paidAt: entry.paid_at ?? undefined,
    paymentReference: entry.payment_reference ?? undefined,
    createdAt: entry.created_at,
    updatedAt: entry.updated_at,
  };
}

function mapSupabaseTextNote(note: SupabaseTextNote): TextNote {
  const color = note.color_key;
  const colorKey: TextNoteColor =
    color === 'pine' ||
    color === 'sand' ||
    color === 'clay' ||
    color === 'lavender' ||
    color === 'sky'
      ? color
      : 'default';
  return {
    id: note.id,
    userId: note.user_id,
    title: note.title ?? '',
    content: note.content ?? '',
    contentFormat: 'plain',
    tags: Array.isArray(note.tags) ? note.tags.map(normalizeTag).filter(Boolean) : [],
    isPinned: Boolean(note.is_pinned),
    isArchived: Boolean(note.is_archived),
    colorKey,
    wordCount:
      typeof note.word_count === 'number' ? note.word_count : countWords(note.content ?? ''),
    createdAt: note.created_at,
    updatedAt: note.updated_at,
  };
}

interface AppContextValue {
  user: AppUser | null;
  notes: MoneyNote[];
  entries: MoneyEntry[];
  textNotes: TextNote[];
  upiLabels: Record<string, string>;
  loading: boolean;
  syncing: boolean;
  initialSyncing: boolean;
  lastSyncedAt?: string;
  pendingChangeCount: number;
  setUpiLabel: (upiId: string, label?: string) => Promise<void>;
  createNote: (title: string, budgetPaise?: number, colorKey?: TextNoteColor) => Promise<MoneyNote>;
  updateNote: (
    noteId: string,
    title: string,
    budgetPaise?: number,
    colorKey?: TextNoteColor,
  ) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  deleteNotes: (noteIds: string[]) => Promise<void>;
  cloneNote: (
    noteId: string,
    title?: string,
    budgetPaise?: number,
    colorKey?: TextNoteColor,
  ) => Promise<MoneyNote>;
  createEntry: (entry: Omit<MoneyEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<MoneyEntry>;
  updateEntry: (entryId: string, changes: Partial<MoneyEntry>) => Promise<void>;
  deleteEntry: (entryId: string) => Promise<void>;
  deleteEntries: (entryIds: string[]) => Promise<void>;
  cloneEntry: (entryId: string) => Promise<MoneyEntry>;
  togglePaidStatus: (entryId: string, confirmed: boolean, paymentReference?: string) => Promise<void>;
  setEntriesPaidStatus: (entryIds: string[], confirmed: boolean) => Promise<void>;
  createTextNote: (
    input?: Partial<Pick<TextNote, 'title' | 'content' | 'tags' | 'isPinned' | 'colorKey'>>,
  ) => Promise<TextNote>;
  updateTextNote: (
    noteId: string,
    patch: Partial<
      Pick<TextNote, 'title' | 'content' | 'tags' | 'isPinned' | 'isArchived' | 'colorKey'>
    >,
  ) => Promise<void>;
  deleteTextNote: (noteId: string) => Promise<void>;
  deleteTextNotes: (noteIds: string[]) => Promise<void>;
  cloneTextNote: (noteId: string) => Promise<TextNote>;
  signIn: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
  syncData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function parseLocalData(raw: string | null): LocalData {
  if (!raw) return emptyLocalData();
  const parsed = JSON.parse(raw) as Partial<LocalData>;
  return {
    notes: parsed.notes ?? [],
    entries: parsed.entries ?? [],
    textNotes: parsed.textNotes ?? [],
    changes: parsed.changes ?? [],
    lastSyncedAt: parsed.lastSyncedAt,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [notes, setNotes] = useState<MoneyNote[]>([]);
  const [entries, setEntries] = useState<MoneyEntry[]>([]);
  const [textNotes, setTextNotes] = useState<TextNote[]>([]);
  const [upiLabels, setUpiLabels] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [initialSyncing, setInitialSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>();
  const [pendingChangeCount, setPendingChangeCount] = useState(0);
  const userRef = useRef<AppUser | null>(null);
  const dataRef = useRef<LocalData>(emptyLocalData());
  const upiLabelsRef = useRef<Record<string, string>>({});
  const syncInProgressRef = useRef(false);
  const queuedSyncRef = useRef(false);
  const initialSyncDoneRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttemptRef = useRef(0);
  const runBackgroundSyncRef = useRef<() => void>(() => {});

  const clearSyncTimers = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const applyLocalData = useCallback((nextData: LocalData) => {
    const normalized: LocalData = {
      ...nextData,
      textNotes: nextData.textNotes ?? [],
    };
    dataRef.current = normalized;
    setNotes(normalized.notes);
    setEntries(normalized.entries);
    setTextNotes(normalized.textNotes ?? []);
    setLastSyncedAt(normalized.lastSyncedAt);
    setPendingChangeCount(normalized.changes.length);
  }, []);

  const persistLocalData = useCallback(
    async (nextData: LocalData, targetUserId?: string) => {
      applyLocalData(nextData);
      const storageUserId = targetUserId ?? userRef.current?.id;
      if (storageUserId) {
        await AsyncStorage.setItem(accountStorageKey(storageUserId), JSON.stringify(nextData));
      }
    },
    [applyLocalData],
  );

  const performSync = useCallback(
    async (targetUserId: string) => {
      if (syncInProgressRef.current) {
        queuedSyncRef.current = true;
        return;
      }

      clearSyncTimers();
      syncInProgressRef.current = true;
      setSyncing(true);
      try {
        let shouldContinue = true;
        while (shouldContinue) {
          queuedSyncRef.current = false;
          const startingData = dataRef.current;
          const remoteData = await syncLocalData(targetUserId, startingData);
          const startingChangeIds = new Set(
            startingData.changes
              .filter(
                (change) =>
                  remoteData.textNotesSynced ||
                  (change.kind !== 'upsert-text-note' && change.kind !== 'delete-text-note'),
              )
              .map((change) => change.id),
          );
          const nextData = reconcileRemoteWithPending(
            remoteData,
            dataRef.current,
            startingChangeIds,
          );
          await persistLocalData(nextData, targetUserId);
          retryAttemptRef.current = 0;

          shouldContinue =
            queuedSyncRef.current &&
            userRef.current?.id === targetUserId &&
            !userRef.current?.isGuest;
        }
      } finally {
        queuedSyncRef.current = false;
        syncInProgressRef.current = false;
        setSyncing(false);
      }
    },
    [clearSyncTimers, persistLocalData],
  );

  const scheduleRetry = useCallback(() => {
    const activeUser = userRef.current;
    if (!activeUser || activeUser.isGuest || !supabase) return;
    if (dataRef.current.changes.length === 0) return;
    if (retryTimerRef.current) return;

    const delayMs = getSyncRetryDelayMs(retryAttemptRef.current);
    retryAttemptRef.current += 1;
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      runBackgroundSyncRef.current();
    }, delayMs);
  }, []);

  const runBackgroundSync = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser || activeUser.isGuest || !supabase) return;
    try {
      await performSync(activeUser.id);
    } catch (error) {
      console.warn('Background sync failed', error);
      scheduleRetry();
    }
  }, [performSync, scheduleRetry]);

  useEffect(() => {
    runBackgroundSyncRef.current = () => {
      void runBackgroundSync();
    };
  }, [runBackgroundSync]);

  const scheduleDebouncedSync = useCallback(() => {
    const activeUser = userRef.current;
    if (!activeUser || activeUser.isGuest || !supabase) return;
    if (dataRef.current.changes.length === 0) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    retryAttemptRef.current = 0;

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void runBackgroundSync();
    }, AUTO_SYNC_DEBOUNCE_MS);
  }, [runBackgroundSync]);

  const saveLocalData = useCallback(
    async (nextData: LocalData, targetUserId?: string) => {
      await persistLocalData(nextData, targetUserId);
      if (nextData.changes.length > 0) {
        scheduleDebouncedSync();
      }
    },
    [persistLocalData, scheduleDebouncedSync],
  );

  const syncData = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser || activeUser.isGuest) {
      throw new Error('Link a Google account to sync your data to the cloud.');
    }
    retryAttemptRef.current = 0;
    await performSync(activeUser.id);
  }, [performSync]);

  useEffect(() => {
    return () => {
      clearSyncTimers();
    };
  }, [clearSyncTimers]);

  useEffect(() => {
    if (!user || user.isGuest || !supabase) return;

    const handleAppStateChange = (nextState: string) => {
      if (nextState === 'background' || nextState === 'inactive') {
        if (dataRef.current.changes.length > 0) {
          clearSyncTimers();
          void runBackgroundSync();
        }
        return;
      }

      if (nextState === 'active') {
        const lastSyncedMs = dataRef.current.lastSyncedAt
          ? Date.parse(dataRef.current.lastSyncedAt)
          : 0;
        const isStale = !lastSyncedMs || Date.now() - lastSyncedMs >= FOREGROUND_SYNC_STALE_MS;
        if (dataRef.current.changes.length > 0 || isStale) {
          void runBackgroundSync();
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    let removeOnlineListener: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => {
        if (dataRef.current.changes.length > 0) {
          void runBackgroundSync();
        }
      };
      window.addEventListener('online', handleOnline);
      removeOnlineListener = () => window.removeEventListener('online', handleOnline);
    }

    return () => {
      subscription.remove();
      removeOnlineListener?.();
    };
  }, [clearSyncTimers, runBackgroundSync, user]);

  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      try {
        if (supabase) {
          const { data: sessionData } = await supabase.auth.getSession();
          const activeUser = sessionData.session?.user;
          if (activeUser && active) {
            const appUser: AppUser = {
              id: activeUser.id,
              email: activeUser.email ?? 'unknown@example.com',
              displayName: activeUser.user_metadata?.full_name ?? activeUser.email ?? 'User',
              avatarUrl: activeUser.user_metadata?.avatar_url ?? activeUser.user_metadata?.picture,
              isGuest: false,
            };
            let stored = await AsyncStorage.getItem(accountStorageKey(appUser.id));
            if (!stored) {
              const legacyStored = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
              if (legacyStored) {
                const legacyData = JSON.parse(legacyStored) as Pick<LocalData, 'notes' | 'entries'>;
                const migratedData = { ...emptyLocalData(), ...legacyData };
                stored = JSON.stringify(migratedData);
                await AsyncStorage.setItem(accountStorageKey(appUser.id), stored);
                await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
              }
            }
            const loadedData = parseLocalData(stored);
            const storedLabels = await AsyncStorage.getItem(upiLabelsStorageKey(appUser.id));
            const loadedLabels = parseUpiLabels(storedLabels);
            if (active) {
              userRef.current = appUser;
              upiLabelsRef.current = loadedLabels;
              setUpiLabels(loadedLabels);
              applyLocalData(loadedData);
              setUser(appUser);
            }
            return;
          }
        }

        const guestEnabled = await AsyncStorage.getItem(GUEST_MODE_KEY);
        if (guestEnabled === 'true' && active) {
          const [storedGuest, storedGuestLabels] = await Promise.all([
            AsyncStorage.getItem(accountStorageKey(GUEST_USER_ID)),
            AsyncStorage.getItem(upiLabelsStorageKey(GUEST_USER_ID)),
          ]);
          const loadedData = parseLocalData(storedGuest);
          const loadedLabels = parseUpiLabels(storedGuestLabels);
          userRef.current = GUEST_USER;
          upiLabelsRef.current = loadedLabels;
          setUpiLabels(loadedLabels);
          applyLocalData(loadedData);
          setUser(GUEST_USER);
        }
      } catch (error) {
        console.warn('Unable to restore app data', error);
      } finally {
        if (active) setLoading(false);
      }
    };

    void bootstrap();
    return () => {
      active = false;
    };
  }, [applyLocalData]);

  useEffect(() => {
    if (!user || user.isGuest || initialSyncDoneRef.current) return;
    initialSyncDoneRef.current = true;
    setInitialSyncing(true);
    void runBackgroundSync().finally(() => setInitialSyncing(false));
  }, [runBackgroundSync, user]);

  const createNote = useCallback(
    async (title: string, budgetPaise?: number, colorKey?: TextNoteColor) => {
      const trimmedTitle = title.trim();
      if (!trimmedTitle) {
        throw new Error('Please provide a note title.');
      }
      if (!user) {
        throw new Error('Sign in to continue.');
      }
      const timestamp = new Date().toISOString();
      const normalizedBudget = budgetPaise && budgetPaise > 0 ? budgetPaise : undefined;
      const normalizedColor = colorKey && colorKey !== 'default' ? colorKey : undefined;
      const note: MoneyNote = {
        id: makeId(),
        userId: user.id,
        title: trimmedTitle,
        budgetPaise: normalizedBudget,
        colorKey: normalizedColor,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const current = dataRef.current;
      await saveLocalData({
        ...current,
        notes: [note, ...current.notes],
        changes: [...current.changes, { id: makeId(), kind: 'upsert-note', note }],
      });
      return note;
    },
    [saveLocalData, user],
  );

  const updateNote = useCallback(
    async (noteId: string, title: string, budgetPaise?: number, colorKey?: TextNoteColor) => {
      const trimmedTitle = title.trim();
      if (!trimmedTitle) {
        throw new Error('Note title cannot be empty.');
      }
      if (!user) {
        throw new Error('Sign in to continue.');
      }
      const current = dataRef.current;
      const existing = current.notes.find((note) => note.id === noteId);
      if (!existing) throw new Error('Note not found.');
      const normalizedBudget = budgetPaise && budgetPaise > 0 ? budgetPaise : undefined;
      const resolvedColor =
        colorKey !== undefined
          ? colorKey !== 'default'
            ? colorKey
            : undefined
          : existing.colorKey;
      const note: MoneyNote = {
        ...existing,
        title: trimmedTitle,
        budgetPaise: normalizedBudget,
        colorKey: resolvedColor,
        updatedAt: new Date().toISOString(),
      };
      await saveLocalData({
        ...current,
        notes: current.notes.map((item) => (item.id === noteId ? note : item)),
        changes: [...current.changes, { id: makeId(), kind: 'upsert-note', note }],
      });
    },
    [saveLocalData, user],
  );

  const deleteNotes = useCallback(async (noteIds: string[]) => {
    if (!user) {
      throw new Error('Sign in to continue.');
    }
    const selectedIds = new Set(noteIds);
    if (selectedIds.size === 0) return;
    const current = dataRef.current;
    const removedNotes = current.notes.filter((note) => selectedIds.has(note.id));
    if (removedNotes.length !== selectedIds.size) throw new Error('One or more notes could not be found.');
    const timestamp = new Date().toISOString();
    const removedEntries = current.entries.filter((entry) => selectedIds.has(entry.noteId));
    const changes: PendingChange[] = removedEntries.map((entry) => ({ id: makeId(), kind: 'delete-entry', entryId: entry.id, deletedAt: timestamp }));
    changes.push(...removedNotes.map((note) => ({ id: makeId(), kind: 'delete-note' as const, noteId: note.id, deletedAt: timestamp })));
    await saveLocalData({
      ...current,
      notes: current.notes.filter((note) => !selectedIds.has(note.id)),
      entries: current.entries.filter((entry) => !selectedIds.has(entry.noteId)),
      changes: [...current.changes, ...changes],
    });
  }, [saveLocalData, user]);

  const deleteNote = useCallback(async (noteId: string) => {
    await deleteNotes([noteId]);
  }, [deleteNotes]);

  const createTextNote = useCallback(
    async (
      input: Partial<Pick<TextNote, 'title' | 'content' | 'tags' | 'isPinned' | 'colorKey'>> = {},
    ) => {
      if (!user) {
        throw new Error('Sign in to continue.');
      }
      const timestamp = new Date().toISOString();
      const content = input.content ?? '';
      const cleanTags = Array.from(
        new Set((input.tags ?? []).map(normalizeTag).filter(Boolean)),
      );
      const textNote: TextNote = {
        id: makeId(),
        userId: user.id,
        title: input.title?.trim() ?? '',
        content,
        contentFormat: 'plain',
        tags: cleanTags,
        isPinned: Boolean(input.isPinned),
        isArchived: false,
        colorKey: input.colorKey ?? 'default',
        wordCount: countWords(content),
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const current = dataRef.current;
      await saveLocalData({
        ...current,
        textNotes: [textNote, ...(current.textNotes ?? [])],
        changes: [...current.changes, { id: makeId(), kind: 'upsert-text-note', textNote }],
      });
      return textNote;
    },
    [saveLocalData, user],
  );

  const updateTextNote = useCallback(
    async (
      noteId: string,
      patch: Partial<
        Pick<TextNote, 'title' | 'content' | 'tags' | 'isPinned' | 'isArchived' | 'colorKey'>
      >,
    ) => {
      if (!user) {
        throw new Error('Sign in to continue.');
      }
      const current = dataRef.current;
      const currentTextNotes = current.textNotes ?? [];
      const existing = currentTextNotes.find((note) => note.id === noteId);
      if (!existing) throw new Error('Note not found.');

      const nextContent = patch.content !== undefined ? patch.content : existing.content;
      const nextTags =
        patch.tags !== undefined
          ? Array.from(new Set(patch.tags.map(normalizeTag).filter(Boolean)))
          : existing.tags;

      const updated: TextNote = {
        ...existing,
        ...patch,
        title: patch.title !== undefined ? patch.title : existing.title,
        content: nextContent,
        tags: nextTags,
        wordCount: countWords(nextContent),
        updatedAt: new Date().toISOString(),
      };
      await saveLocalData({
        ...current,
        textNotes: currentTextNotes.map((item) => (item.id === noteId ? updated : item)),
        changes: [...current.changes, { id: makeId(), kind: 'upsert-text-note', textNote: updated }],
      });
    },
    [saveLocalData, user],
  );

  const deleteTextNotes = useCallback(
    async (noteIds: string[]) => {
      if (!user) {
        throw new Error('Sign in to continue.');
      }
      const selectedIds = new Set(noteIds);
      if (selectedIds.size === 0) return;
      const current = dataRef.current;
      const currentTextNotes = current.textNotes ?? [];
      const removed = currentTextNotes.filter((note) => selectedIds.has(note.id));
      if (removed.length === 0) return;
      const timestamp = new Date().toISOString();
      const changes: PendingChange[] = removed.map((note) => ({
        id: makeId(),
        kind: 'delete-text-note',
        textNoteId: note.id,
        deletedAt: timestamp,
      }));
      await saveLocalData({
        ...current,
        textNotes: currentTextNotes.filter((note) => !selectedIds.has(note.id)),
        changes: [...current.changes, ...changes],
      });
    },
    [saveLocalData, user],
  );

  const deleteTextNote = useCallback(
    async (noteId: string) => {
      await deleteTextNotes([noteId]);
    },
    [deleteTextNotes],
  );

  const cloneTextNote = useCallback(
    async (noteId: string) => {
      if (!user) {
        throw new Error('Sign in to continue.');
      }
      const current = dataRef.current;
      const currentTextNotes = current.textNotes ?? [];
      const original = currentTextNotes.find((note) => note.id === noteId);
      if (!original) throw new Error('Note not found.');

      const timestamp = new Date().toISOString();
      const copyTitle = original.title.trim()
        ? `${original.title.trim()} (Copy)`
        : `${getDisplayNoteTitle(original)} (Copy)`;
      const duplicated: TextNote = {
        ...original,
        id: makeId(),
        userId: user.id,
        title: copyTitle,
        isPinned: false,
        isArchived: false,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await saveLocalData({
        ...current,
        textNotes: [duplicated, ...currentTextNotes],
        changes: [
          ...current.changes,
          { id: makeId(), kind: 'upsert-text-note', textNote: duplicated },
        ],
      });
      return duplicated;
    },
    [saveLocalData, user],
  );

  const cloneNote = useCallback(
    async (noteId: string, title?: string, budgetPaise?: number, colorKey?: TextNoteColor) => {
      const current = dataRef.current;
      const original = current.notes.find((note) => note.id === noteId);
      if (!original) {
        throw new Error('Note not found.');
      }

      if (!user) {
        throw new Error('Sign in to continue.');
      }
      const timestamp = new Date().toISOString();
      const normalizedBudget = budgetPaise && budgetPaise > 0 ? budgetPaise : undefined;
      const resolvedColor =
        colorKey !== undefined
          ? colorKey !== 'default'
            ? colorKey
            : undefined
          : original.colorKey;
      const newNote: MoneyNote = {
        id: makeId(),
        userId: user.id,
        title: title?.trim() || `${original.title}`,
        budgetPaise: normalizedBudget,
        colorKey: resolvedColor,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    const clonedEntries = current.entries
      .filter((entry) => entry.noteId === noteId)
      .map((entry, index): MoneyEntry => {
        const entryTimestamp = new Date(Date.parse(timestamp) + index).toISOString();
        return {
          ...entry,
          id: makeId(),
          noteId: newNote.id,
          status: 'PENDING',
          paidAt: undefined,
          paymentReference: undefined,
          createdAt: entryTimestamp,
          updatedAt: entryTimestamp,
        };
      });
    await saveLocalData({
      ...current,
      notes: [newNote, ...current.notes],
      entries: [...clonedEntries, ...current.entries],
      changes: [
        ...current.changes,
        { id: makeId(), kind: 'upsert-note', note: newNote },
        ...clonedEntries.map((entry) => ({ id: makeId(), kind: 'upsert-entry' as const, entry })),
      ],
    });
    return newNote;
  }, [saveLocalData, user]);

  const createEntry = useCallback(async (entry: Omit<MoneyEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user) {
      throw new Error('Sign in to continue.');
    }
    const timestamp = new Date().toISOString();
    const nextEntry: MoneyEntry = { ...entry, id: makeId(), userId: user.id, createdAt: timestamp, updatedAt: timestamp };
    const current = dataRef.current;
    await saveLocalData({
      ...current,
      entries: [nextEntry, ...current.entries],
      changes: [...current.changes, { id: makeId(), kind: 'upsert-entry', entry: nextEntry }],
    });
    return nextEntry;
  }, [saveLocalData, user]);

  const updateEntry = useCallback(async (entryId: string, changes: Partial<MoneyEntry>) => {
    if (!user) {
      throw new Error('Sign in to continue.');
    }
    const current = dataRef.current;
    const existing = current.entries.find((entry) => entry.id === entryId);
    if (!existing) throw new Error('Entry not found.');
    const updatedEntry = {
      ...existing,
      ...changes,
      id: existing.id,
      userId: existing.userId,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    await saveLocalData({
      ...current,
      entries: current.entries.map((entry) => entry.id === entryId ? updatedEntry : entry),
      changes: [...current.changes, { id: makeId(), kind: 'upsert-entry', entry: updatedEntry }],
    });
  }, [saveLocalData, user]);

  const deleteEntries = useCallback(async (entryIds: string[]) => {
    if (!user) {
      throw new Error('Sign in to continue.');
    }
    const selectedIds = new Set(entryIds);
    if (selectedIds.size === 0) return;
    const current = dataRef.current;
    const removedEntries = current.entries.filter((entry) => selectedIds.has(entry.id));
    if (removedEntries.length !== selectedIds.size) throw new Error('One or more entries could not be found.');
    const timestamp = new Date().toISOString();
    const changes: PendingChange[] = removedEntries.map((entry) => ({ id: makeId(), kind: 'delete-entry', entryId: entry.id, deletedAt: timestamp }));
    await saveLocalData({
      ...current,
      entries: current.entries.filter((entry) => !selectedIds.has(entry.id)),
      changes: [...current.changes, ...changes],
    });
  }, [saveLocalData, user]);

  const deleteEntry = useCallback(async (entryId: string) => {
    await deleteEntries([entryId]);
  }, [deleteEntries]);

  const cloneEntry = useCallback(async (entryId: string) => {
    const original = dataRef.current.entries.find((entry) => entry.id === entryId);
    if (!original) {
      throw new Error('Entry not found.');
    }
    if (!user) {
      throw new Error('Sign in to continue.');
    }
    const timestamp = new Date().toISOString();
    const cloned: MoneyEntry = {
      ...original,
      id: makeId(),
      status: 'PENDING',
      paidAt: undefined,
      paymentReference: undefined,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const current = dataRef.current;
    await saveLocalData({
      ...current,
      entries: [cloned, ...current.entries],
      changes: [...current.changes, { id: makeId(), kind: 'upsert-entry', entry: cloned }],
    });
    return cloned;
  }, [saveLocalData, user]);

  const togglePaidStatus = useCallback(async (entryId: string, confirmed: boolean, paymentReference?: string) => {
    const current = dataRef.current;
    const currentEntry = current.entries.find((entry) => entry.id === entryId);
    if (!currentEntry) {
      throw new Error('Entry not found.');
    }

    const updatedAt = new Date().toISOString();
    const paidAt = confirmed ? updatedAt : undefined;
    const nextStatus = confirmed ? 'PAID' : 'PENDING';

    const updatedEntry: MoneyEntry = {
      ...currentEntry,
      status: nextStatus,
      paidAt,
      paymentReference: confirmed ? paymentReference ?? currentEntry.paymentReference : undefined,
      updatedAt,
    };
    await saveLocalData({
      ...current,
      entries: current.entries.map((entry) => entry.id === entryId ? updatedEntry : entry),
      changes: [...current.changes, { id: makeId(), kind: 'upsert-entry', entry: updatedEntry }],
    });
  }, [saveLocalData]);

  const setEntriesPaidStatus = useCallback(async (entryIds: string[], confirmed: boolean) => {
    const selectedIds = new Set(entryIds);
    if (selectedIds.size === 0) return;
    const current = dataRef.current;
    const selectedEntries = current.entries.filter((entry) => selectedIds.has(entry.id));
    if (selectedEntries.length !== selectedIds.size) throw new Error('One or more entries could not be found.');
    const updatedAt = new Date().toISOString();
    const nextStatus: EntryStatus = confirmed ? 'PAID' : 'PENDING';
    const updatedEntries = selectedEntries.map((entry): MoneyEntry => ({
      ...entry,
      status: nextStatus,
      paidAt: confirmed ? updatedAt : undefined,
      paymentReference: confirmed ? entry.paymentReference : undefined,
      updatedAt,
    }));
    const updatedEntryMap = new Map(updatedEntries.map((entry) => [entry.id, entry]));
    await saveLocalData({
      ...current,
      entries: current.entries.map((entry) => updatedEntryMap.get(entry.id) ?? entry),
      changes: [...current.changes, ...updatedEntries.map((entry) => ({ id: makeId(), kind: 'upsert-entry' as const, entry }))],
    });
  }, [saveLocalData]);

  const setUpiLabel = useCallback(async (upiId: string, label?: string) => {
    const key = upiId.trim().toLowerCase();
    if (!key) return;
    const activeUser = userRef.current;
    if (!activeUser) return;

    const trimmedLabel = label?.trim();
    const nextLabels = { ...upiLabelsRef.current };
    if (trimmedLabel) {
      nextLabels[key] = trimmedLabel;
    } else {
      delete nextLabels[key];
    }

    upiLabelsRef.current = nextLabels;
    setUpiLabels(nextLabels);
    await AsyncStorage.setItem(upiLabelsStorageKey(activeUser.id), JSON.stringify(nextLabels));
  }, []);

  const continueAsGuest = useCallback(async () => {
    await AsyncStorage.setItem(GUEST_MODE_KEY, 'true');
    let storedGuest = await AsyncStorage.getItem(accountStorageKey(GUEST_USER_ID));
    if (!storedGuest) {
      const legacyStored = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyStored) {
        const legacyData = JSON.parse(legacyStored) as Pick<LocalData, 'notes' | 'entries'>;
        const migratedData: LocalData = { ...emptyLocalData(), ...legacyData };
        storedGuest = JSON.stringify(migratedData);
        await AsyncStorage.setItem(accountStorageKey(GUEST_USER_ID), storedGuest);
        await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }
    const storedGuestLabels = await AsyncStorage.getItem(upiLabelsStorageKey(GUEST_USER_ID));
    const loadedData = parseLocalData(storedGuest);
    const loadedLabels = parseUpiLabels(storedGuestLabels);
    userRef.current = GUEST_USER;
    upiLabelsRef.current = loadedLabels;
    setUpiLabels(loadedLabels);
    applyLocalData(loadedData);
    setUser(GUEST_USER);
  }, [applyLocalData]);

  const signIn = useCallback(async () => {
    await signInWithGoogle();
    const userData = await supabase?.auth.getUser();
    const sessionUser = userData?.data.user;
    if (sessionUser) {
      const appUser: AppUser = {
        id: sessionUser.id,
        email: sessionUser.email ?? 'unknown@example.com',
        displayName: sessionUser.user_metadata?.full_name ?? sessionUser.email ?? 'User',
        avatarUrl: sessionUser.user_metadata?.avatar_url ?? sessionUser.user_metadata?.picture,
        isGuest: false,
      };

      const [storedAccount, storedAccountLabels] = await Promise.all([
        AsyncStorage.getItem(accountStorageKey(appUser.id)),
        AsyncStorage.getItem(upiLabelsStorageKey(appUser.id)),
      ]);
      const accountData = parseLocalData(storedAccount);
      const accountLabels = parseUpiLabels(storedAccountLabels);

      const wasGuest = userRef.current?.isGuest;
      const guestRaw = wasGuest ? null : await AsyncStorage.getItem(accountStorageKey(GUEST_USER_ID));
      const guestData = wasGuest ? dataRef.current : parseLocalData(guestRaw);
      const guestLabels = wasGuest
        ? upiLabelsRef.current
        : parseUpiLabels(await AsyncStorage.getItem(upiLabelsStorageKey(GUEST_USER_ID)));
      const mergedData = mergeGuestDataIntoAccount(guestData, accountData, appUser.id);
      const mergedLabels = { ...guestLabels, ...accountLabels };

      await AsyncStorage.setItem(accountStorageKey(appUser.id), JSON.stringify(mergedData));
      await AsyncStorage.setItem(upiLabelsStorageKey(appUser.id), JSON.stringify(mergedLabels));
      await AsyncStorage.removeItem(accountStorageKey(GUEST_USER_ID));
      await AsyncStorage.removeItem(upiLabelsStorageKey(GUEST_USER_ID));
      await AsyncStorage.removeItem(GUEST_MODE_KEY);

      initialSyncDoneRef.current = true;
      setInitialSyncing(true);
      userRef.current = appUser;
      upiLabelsRef.current = mergedLabels;
      setUpiLabels(mergedLabels);
      applyLocalData(mergedData);
      setUser(appUser);

      try {
        await performSync(appUser.id);
      } catch (error) {
        console.warn('Post-sign-in sync failed', error);
        scheduleRetry();
      } finally {
        setInitialSyncing(false);
      }
    }
  }, [applyLocalData, performSync, scheduleRetry]);

  const signOut = useCallback(async () => {
    if (syncInProgressRef.current) {
      throw new Error('Wait for sync to finish before signing out.');
    }
    clearSyncTimers();
    retryAttemptRef.current = 0;
    const currentUser = userRef.current;
    if (currentUser && !currentUser.isGuest && supabase) {
      await signOutUser();
    }
    if (currentUser) {
      await AsyncStorage.removeItem(accountStorageKey(currentUser.id));
      await AsyncStorage.removeItem(upiLabelsStorageKey(currentUser.id));
    }
    await AsyncStorage.removeItem(GUEST_MODE_KEY);
    userRef.current = null;
    upiLabelsRef.current = {};
    setUpiLabels({});
    applyLocalData(emptyLocalData());
    setUser(null);
    initialSyncDoneRef.current = false;
  }, [applyLocalData, clearSyncTimers]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      notes,
      entries,
      textNotes,
      upiLabels,
      loading,
      syncing,
      initialSyncing,
      lastSyncedAt,
      pendingChangeCount,
      setUpiLabel,
      createNote,
      updateNote,
      deleteNote,
      deleteNotes,
      cloneNote,
      createEntry,
      updateEntry,
      deleteEntry,
      deleteEntries,
      cloneEntry,
      setEntriesPaidStatus,
      togglePaidStatus,
      createTextNote,
      updateTextNote,
      deleteTextNote,
      deleteTextNotes,
      cloneTextNote,
      signIn,
      continueAsGuest,
      signOut,
      syncData,
    }),
    [createEntry, createNote, createTextNote, cloneEntry, cloneNote, cloneTextNote, continueAsGuest, deleteEntries, deleteEntry, deleteNote, deleteNotes, deleteTextNote, deleteTextNotes, entries, initialSyncing, lastSyncedAt, loading, notes, pendingChangeCount, setEntriesPaidStatus, setUpiLabel, signIn, signOut, syncData, syncing, textNotes, togglePaidStatus, updateEntry, updateNote, updateTextNote, upiLabels, user],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppData() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppData must be used inside AppProvider');
  }
  return context;
}
