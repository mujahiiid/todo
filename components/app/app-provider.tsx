"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { demoState, portfolioDemoState } from "@/lib/demo-data";
import type { AppState, CompletionLog, RoutineBlock, RoutinePage, TaskStatus, UserSettings } from "@/lib/types";
import { uid } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { accountStorageKey, createSnapshot, isAppState, legacyStorageKey, mergeAppStates, newestSnapshot, parseStoredSnapshot, pendingMergeKey } from "@/lib/state-storage";

type Context = {
  state: AppState; hydrated: boolean; demo: boolean;
  syncInfo: { status: "checking" | "guest" | "connected" | "local" | "error" | "paused"; email: string | null; message: string | null };
  pauseSync: () => void;
  resumeSync: () => void;
  switchAccount: () => Promise<boolean>;
  addPage: (template: "blank" | "daily" | "habit", name: string) => string;
  updatePage: (id: string, patch: Partial<RoutinePage>) => void; deletePage: (id: string) => void; duplicatePage: (id: string) => void;
  reorderPages: (active: string, over: string) => void; addBlock: (pageId: string, block: RoutineBlock) => void;
  updateBlock: (pageId: string, blockId: string, patch: Partial<RoutineBlock>) => void; deleteBlock: (pageId: string, blockId: string) => void;
  reorderBlocks: (pageId: string, active: string, over: string) => void;
  setStatus: (taskId: string, date: string, slotId: string, status: TaskStatus) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
};

const AppContext = createContext<Context | null>(null);
const pausedSyncKey = "ritual-paused-sync-v1";
const emptyState: AppState = { pages: [], logs: [], settings: demoState.settings };

function newLocalState(): AppState {
  return {
    ...emptyState,
    settings: { ...emptyState.settings, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" },
  };
}

export function AppProvider({ children, demo = false }: { children: React.ReactNode; demo?: boolean }) {
  const [state, setState] = useState<AppState>(demo ? portfolioDemoState : emptyState);
  const [hydrated, setHydrated] = useState(demo);
  const [syncInfo, setSyncInfo] = useState<Context["syncInfo"]>({ status: "checking", email: null, message: null });
  const syncUserId = useRef<string | null>(null);
  const localKey = useRef(legacyStorageKey);
  const loadedState = useRef<AppState | null>(null);
  const activeSave = useRef<AbortController | null>(null);

  const pauseSync = useCallback(() => {
    localStorage.setItem(pausedSyncKey, localKey.current);
    syncUserId.current = null;
    activeSave.current?.abort();
    setSyncInfo((current) => ({ ...current, status: "paused", message: null }));
  }, []);

  const resumeSync = useCallback(() => {
    localStorage.removeItem(pausedSyncKey);
    window.history.replaceState(null, "", "/app?view=settings");
    window.location.reload();
  }, []);

  const switchAccount = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return false;

    const previousUserId = syncUserId.current;
    syncUserId.current = null;
    activeSave.current?.abort();

    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        syncUserId.current = previousUserId;
        return false;
      }
    } catch {
      syncUserId.current = previousUserId;
      return false;
    }

    localStorage.removeItem(pausedSyncKey);
    window.location.replace(new URL("/login", window.location.origin));
    return true;
  }, []);

  useEffect(() => {
    if (demo) return;
    const timer = window.setTimeout(async () => {
      const pausedLocalKey = localStorage.getItem(pausedSyncKey);
      if (pausedLocalKey) {
        localKey.current = pausedLocalKey;
        const snapshot = parseStoredSnapshot(localStorage.getItem(pausedLocalKey));
        const localState = snapshot?.state ?? newLocalState();
        loadedState.current = localState;
        setState(localState);
        setSyncInfo({ status: "paused", email: null, message: null });
        setHydrated(true);
        return;
      }
      const legacy = parseStoredSnapshot(localStorage.getItem(legacyStorageKey));
      let selected = legacy;
      const supabase = createClient();
      if (!supabase) setSyncInfo({ status: "local", email: null, message: null });
      if (supabase) try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        const { data: { user }, error: authError } = session
          ? await supabase.auth.getUser()
          : await supabase.auth.signInAnonymously();
        if (authError) console.error("[Ritual sync] Could not read the authenticated user", authError.message);
        if (user) {
          const storageKey = accountStorageKey(user.id);
          localKey.current = storageKey;
          const local = parseStoredSnapshot(localStorage.getItem(storageKey));
          selected = local;
          const email = !user.is_anonymous && user.email_confirmed_at ? user.email ?? null : null;
          const importKey = email ? pendingMergeKey(email) : null;
          const pendingAccountMerge = importKey ? parseStoredSnapshot(localStorage.getItem(importKey)) : null;
          const accountStatus = email ? "connected" : "guest";
          setSyncInfo({ status: accountStatus, email, message: null });
          const { data, error } = await supabase.from("user_app_states").select("state,updated_at").eq("user_id", user.id).maybeSingle();
          if (error) {
            console.error("[Ritual sync] Could not load cloud data", error.message);
            setSyncInfo((current) => ({ ...current, status: "error", message: "Could not load your saved habits from the cloud." }));
          }
          const remote = data && isAppState(data.state) ? createSnapshot(data.state, data.updated_at) : null;
          selected ??= createSnapshot(newLocalState());
          const base = newestSnapshot(remote, local) ?? (user.is_anonymous && !error ? legacy : null) ?? selected;
          selected = pendingAccountMerge && !error
            ? createSnapshot(mergeAppStates(pendingAccountMerge.state, base.state))
            : base;
          if (!error) syncUserId.current = user.id;
          if (!error && (pendingAccountMerge || (!remote && (local || (user.is_anonymous && legacy))) || (remote && selected !== remote))) {
            const { error: saveError } = await supabase.from("user_app_states").upsert({ user_id: user.id, state: selected.state, updated_at: selected.updatedAt });
            if (saveError) {
              console.error("[Ritual sync] Could not reconcile cloud data", saveError.message);
              setSyncInfo((current) => ({ ...current, status: "error", message: "Could not save merged habits to the cloud." }));
            } else {
              if (importKey && pendingAccountMerge) localStorage.removeItem(importKey);
              setSyncInfo((current) => ({ ...current, message: null }));
            }
          }
        } else {
          setSyncInfo({ status: "error", email: null, message: "Could not create or restore a sync session." });
        }
      } catch (error) {
        console.error("[Ritual sync] Could not initialize sync", error);
        setSyncInfo({ status: "error", email: null, message: "Could not connect to cloud sync. Reload and try again." });
      }
      selected ??= createSnapshot(newLocalState());
      if (syncUserId.current) localStorage.setItem(localKey.current, JSON.stringify(selected));
      loadedState.current = selected.state;
      setState(selected.state); setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [demo]);
  useEffect(() => {
    if (demo || !hydrated || loadedState.current === state) return;
    const snapshot = createSnapshot(state);
    localStorage.setItem(localKey.current, JSON.stringify(snapshot));
    if (!syncUserId.current) return;
    const timer = window.setTimeout(async () => {
      const userId = syncUserId.current;
      if (!userId || localStorage.getItem(pausedSyncKey)) return;
      const supabase = createClient();
      if (!supabase) return;
      const controller = new AbortController();
      activeSave.current = controller;
      const { error } = await supabase.from("user_app_states").upsert({ user_id: userId, state: snapshot.state, updated_at: snapshot.updatedAt }).abortSignal(controller.signal);
      if (activeSave.current === controller) activeSave.current = null;
      if (controller.signal.aborted || localStorage.getItem(pausedSyncKey)) return;
      if (error) {
        console.error("[Ritual sync] Could not save cloud data", error.message);
        setSyncInfo((current) => ({ ...current, status: "error", message: "Changes are saved on this device but could not sync to the cloud." }));
      } else setSyncInfo((current) => ({ ...current, status: current.email ? "connected" : "guest", message: null }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [demo, hydrated, state]);

  const addPage = useCallback((template: "blank" | "daily" | "habit", name: string) => {
    const id = uid("page"); const created = new Date().toISOString();
    const blocks: RoutineBlock[] = template === "blank" ? [] : [{ id: uid("block"), pageId: id, type: "section", position: 0, config: { text: template === "daily" ? "Daily routine" : "Habit tracker" }, createdAt: created, updatedAt: created }];
    setState((current) => ({ ...current, pages: [...current.pages, { id, name, icon: template === "habit" ? "Target" : "NotebookTabs", color: "#bef264", position: current.pages.length, blocks }] }));
    return id;
  }, []);
  const updatePage = useCallback((id: string, patch: Partial<RoutinePage>) => setState((s) => ({ ...s, pages: s.pages.map((p) => p.id === id ? { ...p, ...patch } : p) })), []);
  const deletePage = useCallback((id: string) => setState((s) => ({ ...s, pages: s.pages.filter((p) => p.id !== id) })), []);
  const duplicatePage = useCallback((id: string) => setState((s) => { const source = s.pages.find((p) => p.id === id); if (!source) return s; const pageId = uid("page"); const blocks = source.blocks.map((b, position) => ({ ...b, id: uid("block"), pageId, position, config: b.config.task ? { ...b.config, task: { ...b.config.task, id: uid("task"), slots: b.config.task.slots.map((slot) => ({ ...slot, id: uid("slot") })) } } : { ...b.config } })); return { ...s, pages: [...s.pages, { ...source, id: pageId, name: `${source.name} copy`, position: s.pages.length, blocks }] }; }), []);
  const reorderPages = useCallback((active: string, over: string) => setState((s) => { const oldIndex = s.pages.findIndex((p) => p.id === active); const newIndex = s.pages.findIndex((p) => p.id === over); return { ...s, pages: arrayMove(s.pages, oldIndex, newIndex).map((p, position) => ({ ...p, position })) }; }), []);
  const addBlock = useCallback((pageId: string, value: RoutineBlock) => setState((s) => ({ ...s, pages: s.pages.map((p) => p.id === pageId ? { ...p, blocks: [...p.blocks, value] } : p) })), []);
  const updateBlock = useCallback((pageId: string, blockId: string, patch: Partial<RoutineBlock>) => setState((s) => ({ ...s, pages: s.pages.map((p) => p.id === pageId ? { ...p, blocks: p.blocks.map((b) => b.id === blockId ? { ...b, ...patch, updatedAt: new Date().toISOString() } : b) } : p) })), []);
  const deleteBlock = useCallback((pageId: string, blockId: string) => setState((s) => ({ ...s, pages: s.pages.map((p) => p.id === pageId ? { ...p, blocks: p.blocks.filter((b) => b.id !== blockId) } : p) })), []);
  const reorderBlocks = useCallback((pageId: string, active: string, over: string) => setState((s) => ({ ...s, pages: s.pages.map((p) => { if (p.id !== pageId) return p; const oldIndex = p.blocks.findIndex((b) => b.id === active); const newIndex = p.blocks.findIndex((b) => b.id === over); return { ...p, blocks: arrayMove(p.blocks, oldIndex, newIndex).map((b, position) => ({ ...b, position })) }; }) })), []);
  const setStatus = useCallback((taskId: string, date: string, slotId: string, status: TaskStatus) => setState((s) => { const other = s.logs.filter((log) => !(log.taskId === taskId && log.date === date && log.slotId === slotId)); const log: CompletionLog = { taskId, date, slotId, status, completedAt: status === "completed" ? new Date().toISOString() : undefined }; return { ...s, logs: status === "pending" ? other : [...other, log] }; }), []);
  const updateSettings = useCallback((patch: Partial<UserSettings>) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } })), []);
  const value = useMemo(() => ({ state, hydrated, demo, syncInfo, pauseSync, resumeSync, switchAccount, addPage, updatePage, deletePage, duplicatePage, reorderPages, addBlock, updateBlock, deleteBlock, reorderBlocks, setStatus, updateSettings }), [state, hydrated, demo, syncInfo, pauseSync, resumeSync, switchAccount, addPage, updatePage, deletePage, duplicatePage, reorderPages, addBlock, updateBlock, deleteBlock, reorderBlocks, setStatus, updateSettings]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useRoutine() { const value = useContext(AppContext); if (!value) throw new Error("useRoutine must be used in AppProvider"); return value; }
