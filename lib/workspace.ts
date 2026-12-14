"use client";

// What the portal remembers about a participant between visits:
//  - "My work": their description, name and organisation, typed once.
//  - Drafts: whatever is in a tool right now, so a refresh or a closed laptop
//    loses nothing.
//  - Handovers: a line carried from one tool into the next.
//
// The account (the saved_work table) is the real copy. The browser keeps a
// mirror so the screen fills in instantly and so nothing is lost if the
// connection drops; every hook reports which of the two it managed to reach.

import { useCallback, useEffect, useRef, useState } from "react";
import { listSaved, saveWork, type SavedItem } from "@/lib/aiClient";

/** Rows in saved_work that are not Story Bank items. */
export const PROFILE_TOOL = "profile";
export const DRAFT_PREFIX = "draft:";
export const isInternalRow = (tool: string) => tool === PROFILE_TOOL || tool.startsWith(DRAFT_PREFIX);

export type SaveStatus = "loading" | "idle" | "saving" | "account" | "device";

function readLocal<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeLocal(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
function removeLocal(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {}
}

interface Stamped<T> {
  at: number;
  value: T;
}

/**
 * One remembered value: loads the browser copy at once, then the account copy,
 * keeps the newer, and saves changes to both (the account after a short pause).
 */
function useRemembered<T>(tool: string, title: string, initial: T) {
  const key = `ss:${tool}`;
  const [value, setValue] = useState<T>(initial);
  const [status, setStatus] = useState<SaveStatus>("loading");
  const [ready, setReady] = useState(false);
  const rowId = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Stamped<T> | null>(null);
  const titleRef = useRef(title);
  titleRef.current = title;

  useEffect(() => {
    let cancelled = false;
    const local = readLocal<Stamped<T>>(key);
    if (local && typeof local.at === "number") {
      latest.current = local;
      setValue(local.value);
    }
    (async () => {
      let rows: SavedItem[] | null = null;
      try {
        rows = await listSaved(tool);
      } catch {
        rows = null;
      }
      if (cancelled) return;
      const row = rows?.[0];
      if (row) {
        rowId.current = row.id;
        const remote = row.data as Stamped<T> | undefined;
        if (remote && typeof remote.at === "number" && (!latest.current || remote.at > latest.current.at)) {
          latest.current = remote;
          setValue(remote.value);
          writeLocal(key, remote);
        }
      }
      setStatus(rows ? "account" : latest.current ? "device" : "idle");
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [key, tool]);

  const push = useCallback(async () => {
    const snapshot = latest.current;
    if (!snapshot) return;
    setStatus("saving");
    try {
      const row = await saveWork({ id: rowId.current, tool, title: titleRef.current, data: snapshot });
      rowId.current = row.id;
      if (latest.current === snapshot) setStatus("account");
    } catch {
      setStatus("device");
    }
  }, [tool]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        latest.current = { at: Date.now(), value: v };
        writeLocal(key, latest.current);
        return v;
      });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(push, 1500);
    },
    [key, push]
  );

  // Send anything still waiting when the page is hidden or closed.
  useEffect(() => {
    const flush = () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
        push();
      }
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [push]);

  const clear = useCallback(() => {
    removeLocal(key);
    latest.current = { at: Date.now(), value: initial };
    setValue(initial);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(push, 300);
    // `initial` is a constant per tool.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, push]);

  return { value, update, status, ready, clear };
}

// ── My work ─────────────────────────────────────────────────────────────────

export interface Profile {
  description: string;
  name: string;
  organisation: string;
}

const EMPTY_PROFILE: Profile = { description: "", name: "", organisation: "" };

export function useProfile() {
  const r = useRemembered<Profile>(PROFILE_TOOL, "My work", EMPTY_PROFILE);
  return { profile: { ...EMPTY_PROFILE, ...r.value }, setProfile: r.update, status: r.status, ready: r.ready };
}

// ── Drafts ──────────────────────────────────────────────────────────────────

/**
 * A tool's working state, kept across refreshes. `initial` must be a constant.
 * `ready` turns true once the saved copy (if any) has been loaded.
 */
export function useDraft<T>(toolId: string, initial: T) {
  const r = useRemembered<T>(`${DRAFT_PREFIX}${toolId}`, `Draft: ${toolId}`, initial);
  return { draft: r.value, setDraft: r.update, status: r.status, ready: r.ready, clearDraft: r.clear };
}

// ── Carry it forward ────────────────────────────────────────────────────────

export interface Handover {
  /** The tool id it is going to, as in lib/episodes/data.ts. */
  to: string;
  /** What it is, so the receiving tool knows where to put it. */
  kind: "metaphor" | "should-statement" | "text" | "messages" | "opening";
  text: string;
  /** Extra fields, e.g. topic and key messages. */
  extra?: Record<string, unknown>;
  /** Where it came from, shown to the participant. */
  from: string;
}

const HANDOVER_KEY = "ss:handover";

/** Leaves something for the next tool to pick up. Travels in this browser tab only. */
export function leaveHandover(h: Handover) {
  try {
    window.sessionStorage.setItem(HANDOVER_KEY, JSON.stringify(h));
  } catch {}
}

/** Picks up whatever was carried here, once. */
export function useHandover(toolId: string, onArrive: (h: Handover) => void) {
  const cb = useRef(onArrive);
  cb.current = onArrive;
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(HANDOVER_KEY);
      if (!raw) return;
      const h = JSON.parse(raw) as Handover;
      if (h.to !== toolId) return;
      window.sessionStorage.removeItem(HANDOVER_KEY);
      cb.current(h);
    } catch {}
  }, [toolId]);
}
