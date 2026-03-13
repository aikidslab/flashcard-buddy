export interface VocabularyEntry {
  english: string;
  meanings: string[];
}

const LEADING_MARKERS = /^[\s"'`~!@#$%^&*()_+=[\]{};:,.<>/?\\|-]+|[\s"'`~!@#$%^&*()_+=[\]{};:,.<>/?\\|-]+$/g;
const LIST_PREFIX = /^\s*(?:\d+[.):-]?|[A-Za-z][.)]|[①-⑳]|[•·-])\s*/;

export function normalizeEnglish(text: string): string {
  return text
    .replace(LIST_PREFIX, "")
    .replace(/\s*\[[^\]]*]\s*$/g, "")
    .replace(/\s*\/[^/\n]{2,}\/\s*$/g, "")
    .replace(/\s+/g, " ")
    .replace(LEADING_MARKERS, "")
    .trim();
}

function normalizeMeaning(text: string): string {
  return text
    .replace(LIST_PREFIX, "")
    .replace(/\s+/g, " ")
    .replace(LEADING_MARKERS, "")
    .trim();
}

export function splitMeanings(input: string | string[] | undefined | null): string[] {
  if (!input) return [];

  const source = Array.isArray(input) ? input.join("\n") : input;

  const tokens = source
    .replace(/\r/g, "\n")
    .replace(/([①-⑳])/g, "\n$1 ")
    .replace(/\s*(\d+[.):-])\s*/g, "\n$1 ")
    .split(/\n|;|\/|\||\s+·\s+|,\s*/)
    .map(normalizeMeaning)
    .filter(Boolean);

  const seen = new Set<string>();

  return tokens.filter((token) => {
    const key = token.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function mergeMeanings(...meaningLists: Array<string[] | undefined>): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();

  for (const meanings of meaningLists) {
    for (const meaning of meanings ?? []) {
      const normalized = normalizeMeaning(meaning);
      if (!normalized) continue;

      const key = normalized.toLowerCase();
      if (seen.has(key)) continue;

      seen.add(key);
      merged.push(normalized);
    }
  }

  return merged;
}

export function formatMeanings(meanings: string[]): string {
  return mergeMeanings(meanings).join(", ");
}

export function mergeVocabularyEntries(entries: VocabularyEntry[]): VocabularyEntry[] {
  const merged = new Map<string, VocabularyEntry>();

  for (const entry of entries) {
    const english = normalizeEnglish(entry.english);
    const meanings = mergeMeanings(splitMeanings(entry.meanings));

    if (!english || meanings.length === 0) continue;

    const key = english.toLowerCase();
    const current = merged.get(key);

    if (!current) {
      merged.set(key, { english, meanings });
      continue;
    }

    current.meanings = mergeMeanings(current.meanings, meanings);
  }

  return Array.from(merged.values());
}
