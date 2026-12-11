/** Describes IDs to add and remove in an administrative assignment PATCH. */
export interface RbacDiff {
  add: number[]
  remove: number[]
}

/**
 * Calculates the set difference between an initial assignment and a draft.
 * @param initial - IDs assigned before editing.
 * @param selected - IDs selected in the draft.
 * @returns Only IDs that need to be added or removed.
 */
export function calculateRbacDiff(initial: number[], selected: number[]): RbacDiff {
  const before = new Set(initial)
  const after = new Set(selected)
  return {
    add: [...after].filter(id => !before.has(id)),
    remove: [...before].filter(id => !after.has(id)),
  }
}
