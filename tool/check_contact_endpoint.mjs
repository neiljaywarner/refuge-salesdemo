// Preflight and smoke check for /api/contact (built-in fetch, zero deps).
// Never prints environment variable values, API keys, webhook URLs, or destination inboxes.
import { pathToFileURL } from 'node:url';
import { readConfig } from '../server/contact.mjs';

export const ENV_GROUPS = {
  webhook: ['CONTACT_WEBHOOK_URL'],
  webhookOptional: ['CONTACT_WEBHOOK_FORMAT', 'CONTACT_WEBHOOK_TOKEN'],
  resend: ['RESEND_API_KEY', 'CONTACT_FROM', 'CONTACT_TO'],
  resendOptional: ['RESEND_API_URL'],
  tuning: [
    'CONTACT_MIN_FILL_MS',
    'CONTACT_RATE_LIMIT',
    'CONTACT_RATE_WINDOW_MS',
    'CONTACT_DELIVERY_TIMEOUT_MS',
    'CONTACT_STORE',
    'TRUST_PROXY',
  ],
  localTest: ['CONTACT_TEST_MODE'],
};

const ALL_KNOWN_VARS = [
  ...ENV_GROUPS.webhook,
  ...ENV_GROUPS.webhookOptional,
  ...ENV_GROUPS.resend,
  ...ENV_GROUPS.resendOptional,
  ...ENV_GROUPS.tuning,
  ...ENV_GROUPS.localTest,
];

function isNonEmpty(env, name) {
  return typeof env[name] === 'string' && env[name].trim() !== '';
}

export function inspectEnv(env = process.env) {
  const config = readConfig(env);
  const setNames = ALL_KNOWN_VARS.filter((name) => isNonEmpty(env, name));
  const missingWebhookNames = ENV_GROUPS.webhook.filter((name) => !isNonEmpty(env, name));
  const missingResendNames = ENV_GROUPS.resend.filter((name) => !isNonEmpty(env, name));
  return {
    enabled: config.enabled,
    channels: config.channels.slice(),
    testMode: config.testMode,
    setNames,
    missingWebhookNames,
    missingResendNames,
  };
}

function normalizeOrigin(origin) {
  const parsed = new URL(origin);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Origin must use http:// or https://');
  }
  return parsed.origin;
}

const DEFAULT_FILLED_MS = 5000;
const MAX_FILLED_MS = 24 * 60 * 60 * 1000;

function parseFilledMs(value) {
  if (value == null || value === '') return DEFAULT_FILLED_MS;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_FILLED_MS) {
    throw Object.assign(
      new Error(`--filled-ms must be a number between 0 and ${MAX_FILLED_MS}.`),
      { code: 'INVALID_ARGS' },
    );
  }
  return Math.round(parsed);
}

export async function checkEndpoint({
  origin,
  submitTest = false,
  confirm = false,
  filledMs = DEFAULT_FILLED_MS,
  fetchImpl = globalThis.fetch,
}) {
  if (submitTest && !confirm) {
    throw Object.assign(
      new Error('Refusing to submit a synthetic lead without --confirm.'),
      { code: 'CONFIRM_REQUIRED' },
    );
  }
  const normalizedFilledMs = parseFilledMs(filledMs);
  const base = normalizeOrigin(origin);
  const endpoint = `${base}/api/contact`;
  const getRes = await fetchImpl(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  let getBody = {};
  try {
    getBody = await getRes.json();
  } catch {
    getBody = {};
  }
  const enabled = getRes.ok && getBody?.enabled === true;
  if (!submitTest) {
    return {
      ok: enabled,
      getStatus: getRes.status,
      enabled,
      submitStatus: null,
      delivered: null,
    };
  }
  if (!enabled) {
    return {
      ok: false,
      getStatus: getRes.status,
      enabled: false,
      submitStatus: null,
      delivered: false,
      error: 'Endpoint reported enabled=false; skipped synthetic POST.',
    };
  }
  const postRes = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Origin: base,
    },
    body: JSON.stringify({
      name: 'Smoke Test',
      role: 'Preflight check',
      community: 'Smoke Test Community',
      email: 'role-test@example.com',
      contact_hp: '',
      page: '/contact/',
      filledMs: normalizedFilledMs,
    }),
  });
  let postBody = {};
  try {
    postBody = await postRes.json();
  } catch {
    postBody = {};
  }
  const acceptedStatus = postRes.status === 200 || postRes.status === 202;
  const delivered = acceptedStatus && postBody?.delivered === true;
  return {
    ok: delivered,
    getStatus: getRes.status,
    enabled: true,
    submitStatus: postRes.status,
    delivered,
    error: delivered ? '' : String(postBody?.error || `HTTP ${postRes.status}`),
  };
}

function parseArgs(argv) {
  const flags = {
    checkEnv: false,
    submitTest: false,
    confirm: false,
    filledMs: DEFAULT_FILLED_MS,
    origin: '',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check-env') flags.checkEnv = true;
    else if (arg === '--submit-test') flags.submitTest = true;
    else if (arg === '--confirm') flags.confirm = true;
    else if (arg === '--filled-ms') {
      const next = argv[i + 1];
      if (next == null || next.startsWith('--')) {
        throw Object.assign(new Error('--filled-ms requires a numeric value.'), {
          code: 'INVALID_ARGS',
        });
      }
      flags.filledMs = parseFilledMs(next);
      i += 1;
    } else if (arg.startsWith('--filled-ms=')) {
      flags.filledMs = parseFilledMs(arg.slice('--filled-ms='.length));
    } else if (!arg.startsWith('--') && !flags.origin) {
      flags.origin = arg;
    }
  }
  return flags;
}

function usage() {
  console.error(
    'Usage:\n' +
      '  node tool/check_contact_endpoint.mjs --check-env\n' +
      '  node tool/check_contact_endpoint.mjs <origin> ' +
      '[--submit-test --confirm [--filled-ms <ms>]]',
  );
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  let flags;
  try {
    flags = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    usage();
    process.exit(2);
  }
  if (flags.checkEnv) {
    const report = inspectEnv(process.env);
    console.log(
      `contact env: enabled=${report.enabled} channels=${report.channels.join('+') || 'none'}`,
    );
    console.log(`set vars (names only): ${report.setNames.join(', ') || 'none'}`);
    if (!report.enabled) {
      console.log(`missing for webhook: ${report.missingWebhookNames.join(', ') || 'none'}`);
      console.log(`missing for resend: ${report.missingResendNames.join(', ') || 'none'}`);
      console.log('local test mode var: CONTACT_TEST_MODE=1');
    }
    process.exit(report.enabled ? 0 : 1);
  }
  if (!flags.origin) {
    usage();
    process.exit(2);
  }
  try {
    const result = await checkEndpoint(flags);
    console.log(
      `GET /api/contact -> status=${result.getStatus} enabled=${result.enabled}`,
    );
    if (flags.submitTest) {
      console.log(
        `POST /api/contact -> status=${result.submitStatus} delivered=${result.delivered}`,
      );
      if (result.error) console.error(`detail: ${result.error}`);
    }
    process.exit(result.ok ? 0 : 1);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    const badArgs = error?.code === 'CONFIRM_REQUIRED' || error?.code === 'INVALID_ARGS';
    process.exit(badArgs ? 2 : 1);
  }
}
