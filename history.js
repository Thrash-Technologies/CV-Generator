/*
 * Undo history for the editor. Copyright (C) 2026 Muhammad Zaini.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Keeps JSON snapshots of the document. Edits with the same key (the same
 * field) that follow each other quickly count as one step.
 */
"use strict";

function createHistory({ limit = 100, pause = 800, longest = 5000 } = {}) {
  let steps = [];
  let at = -1;
  let last = { key: null, time: 0, start: 0 };

  return {
    record(snapshot, key = null) {
      if (snapshot === steps[at]) return;
      const now = Date.now();
      const same = key !== null && key === last.key && at > 0 &&
        now - last.time < pause && now - last.start < longest;
      if (same) {
        steps[at] = snapshot;
      } else {
        steps = steps.slice(0, at + 1);
        steps.push(snapshot);
        if (steps.length > limit) steps.shift();
        at = steps.length - 1;
      }
      last = { key, time: now, start: same ? last.start : now };
    },
    // Move by -1 (undo) or 1 (redo). Returns the snapshot, or null at the end.
    move(step) {
      if (at + step < 0 || at + step >= steps.length) return null;
      at += step;
      last = { key: null, time: 0, start: 0 };
      return steps[at];
    },
    current: () => steps[at] ?? null,
    canUndo: () => at > 0,
    canRedo: () => at < steps.length - 1,
  };
}

// Returns -1 for undo, 1 for redo and 0 for any other key.
function undoKey(e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return 0;
  const key = e.key.toLowerCase();
  if (key === "z") return e.shiftKey ? 1 : -1;
  return key === "y" && !e.shiftKey ? 1 : 0;
}
