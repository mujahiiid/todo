import type { AppState, CompletionLog, RoutinePage } from "@/lib/types";

export const legacyStorageKey = "ritual-app-v1";
export const accountStorageKey = (userId: string) => `ritual-account-v1:${userId}`;
export const pendingMergeKey = (email: string) => `ritual-email-import-v2:${email.trim().toLowerCase()}`;

export interface StateSnapshot {
  version: 2;
  updatedAt: string;
  state: AppState;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isAppState(value: unknown): value is AppState {
  return isRecord(value) && Array.isArray(value.pages) && Array.isArray(value.logs) && isRecord(value.settings);
}

export function parseStoredSnapshot(raw: string | null, migratedAt = new Date().toISOString()): StateSnapshot | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isRecord(parsed) && parsed.version === 2 && typeof parsed.updatedAt === "string" && isAppState(parsed.state)) {
      return parsed as unknown as StateSnapshot;
    }
    if (isAppState(parsed)) return { version: 2, updatedAt: migratedAt, state: parsed };
  } catch { /* ignore invalid browser storage */ }
  return null;
}

export function createSnapshot(state: AppState, updatedAt = new Date().toISOString()): StateSnapshot {
  return { version: 2, updatedAt, state };
}

export function newestSnapshot(local: StateSnapshot | null, remote: StateSnapshot | null) {
  if (!local) return remote;
  if (!remote) return local;
  return Date.parse(remote.updatedAt) > Date.parse(local.updatedAt) ? remote : local;
}

export function mergeAppStates(source: AppState, account: AppState): AppState {
  const pagesById = new Map<string, RoutinePage>(account.pages.map((page) => [page.id, page]));

  for (const sourcePage of source.pages) {
    const accountPage = pagesById.get(sourcePage.id);
    if (!accountPage) {
      pagesById.set(sourcePage.id, sourcePage);
      continue;
    }

    const blocksById = new Map(accountPage.blocks.map((block) => [block.id, block]));
    for (const block of sourcePage.blocks) blocksById.set(block.id, block);
    const blocks = [...blocksById.values()].sort((a, b) => a.position - b.position);
    pagesById.set(sourcePage.id, { ...accountPage, ...sourcePage, blocks: blocks.map((block, position) => ({ ...block, position })) });
  }

  const logsByKey = new Map<string, CompletionLog>();
  for (const log of account.logs) logsByKey.set(`${log.taskId}:${log.date}:${log.slotId}`, log);
  for (const log of source.logs) logsByKey.set(`${log.taskId}:${log.date}:${log.slotId}`, log);

  const pages = [...pagesById.values()].sort((a, b) => a.position - b.position).map((page, position) => ({ ...page, position }));
  return { ...account, ...source, pages, logs: [...logsByKey.values()], settings: { ...account.settings, ...source.settings } };
}
