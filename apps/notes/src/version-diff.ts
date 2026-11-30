export type DiffLineType = 'same' | 'added' | 'removed';

export interface DiffLine {
  type: DiffLineType;
  text: string;
}

/**
 * Line-based LCS diff. Prefix/suffix are trimmed first so the common case
 * (small edit in a long note) stays cheap; oversized middles fall back to a
 * deterministic remove-then-add block instead of freezing the UI.
 */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const prefix = a.slice(0, start).map<DiffLine>((text) => ({ type: 'same', text }));
  const suffix = a.slice(endA).map<DiffLine>((text) => ({ type: 'same', text }));

  if (midA.length * midB.length > 1_000_000) {
    return [
      ...prefix,
      ...midA.map<DiffLine>((text) => ({ type: 'removed', text })),
      ...midB.map<DiffLine>((text) => ({ type: 'added', text })),
      ...suffix,
    ];
  }

  const table: number[][] = Array.from({ length: midA.length + 1 }, () =>
    new Array<number>(midB.length + 1).fill(0),
  );
  for (let i = midA.length - 1; i >= 0; i--) {
    for (let j = midB.length - 1; j >= 0; j--) {
      table[i]![j] =
        midA[i] === midB[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
    }
  }

  const middle: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < midA.length && j < midB.length) {
    if (midA[i] === midB[j]) {
      middle.push({ type: 'same', text: midA[i]! });
      i++;
      j++;
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) {
      middle.push({ type: 'removed', text: midA[i]! });
      i++;
    } else {
      middle.push({ type: 'added', text: midB[j]! });
      j++;
    }
  }
  while (i < midA.length) middle.push({ type: 'removed', text: midA[i++]! });
  while (j < midB.length) middle.push({ type: 'added', text: midB[j++]! });

  return [...prefix, ...middle, ...suffix];
}
