import { existsSync, readFileSync } from 'node:fs';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function dedupeTerms(entries) {
  const seen = new Set();
  const result = [];
  for (const raw of entries) {
    const entry = String(raw ?? '').trim();
    if (!entry) continue;
    const key = entry.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  return result;
}

export function parseDenylist(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  let entries;
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) {
      throw new Error('Confidential partner denylist JSON must be an array of strings');
    }
    entries = parsed;
  } else {
    entries = trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .flatMap((line) => line.split(/[,;]/));
  }
  return dedupeTerms(entries);
}

export function compileDenylist(terms) {
  return dedupeTerms(terms).map((term) => {
    const escaped = escapeRegex(term);
    const start = /^\w/.test(term) ? '\\b' : '(?:^|[^\\w])';
    const end = /\w$/.test(term) ? '\\b' : '(?:$|[^\\w])';
    return new RegExp(`${start}${escaped}${end}`, 'i');
  });
}

export function loadConfidentialDenylist(env = process.env) {
  const terms = [];
  if (env.CONFIDENTIAL_PARTNER_DENYLIST) {
    terms.push(...parseDenylist(env.CONFIDENTIAL_PARTNER_DENYLIST));
  }
  const filePath = env.CONFIDENTIAL_PARTNER_DENYLIST_FILE?.trim();
  if (filePath) {
    if (!existsSync(filePath)) {
      throw new Error(`CONFIDENTIAL_PARTNER_DENYLIST_FILE does not exist: ${filePath}`);
    }
    terms.push(...parseDenylist(readFileSync(filePath, 'utf8')));
  }
  return compileDenylist(terms);
}

export function hasDenylistedTerm(text, patterns) {
  return patterns.some((pattern) => pattern.test(text));
}
