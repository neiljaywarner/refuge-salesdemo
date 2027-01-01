import { existsSync, readFileSync } from 'node:fs';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function dedupeTerms(entries) {
  const seen = new Set();
  const result = [];
  for (const raw of entries) {
    if (typeof raw !== 'string') {
      throw new Error('Confidential partner denylist entries must be strings');
    }
    const entry = raw.trim();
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
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Confidential partner denylist JSON must be a valid JSON array of strings');
    }
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== 'string')) {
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
  const rawEnv = typeof env.CONFIDENTIAL_PARTNER_DENYLIST === 'string'
    ? env.CONFIDENTIAL_PARTNER_DENYLIST.trim()
    : '';
  const filePath = env.CONFIDENTIAL_PARTNER_DENYLIST_FILE?.trim();
  const configured = Boolean(rawEnv || filePath);

  if (rawEnv) {
    terms.push(...parseDenylist(rawEnv));
  }
  if (filePath) {
    if (!existsSync(filePath)) {
      throw new Error(`CONFIDENTIAL_PARTNER_DENYLIST_FILE does not exist: ${filePath}`);
    }
    terms.push(...parseDenylist(readFileSync(filePath, 'utf8')));
  }
  const patterns = compileDenylist(terms);
  if (configured && patterns.length === 0) {
    throw new Error('Confidential partner denylist configuration produced no terms');
  }
  const required = env.REQUIRE_CONFIDENTIAL_DENYLIST === '1' || env.REQUIRE_CONFIDENTIAL_DENYLIST === 'true';
  if (required && patterns.length === 0) {
    throw new Error('Confidential partner denylist is required when REQUIRE_CONFIDENTIAL_DENYLIST is enabled');
  }
  return patterns;
}

export function hasDenylistedTerm(text, patterns) {
  return patterns.some((pattern) => pattern.test(text));
}
