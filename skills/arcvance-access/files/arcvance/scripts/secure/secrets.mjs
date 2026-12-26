// Finds keys, passwords and private files in text. A found value is never returned whole: only a mask and a fingerprint.
import crypto from 'node:crypto';

// [id, what it is, pattern (group 1 is the value when there is one), sure?, where to cancel it]
const R = (id, label, re, sure, revoke) => ({ id, label, re, sure, revoke });
export const RULES = [
  R('private-key', 'Private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----/, true, 'Make a new key pair and remove the old public key wherever it is trusted'),
  R('aws', 'AWS access key', /\b((?:AKIA|ASIA)[0-9A-Z]{16})\b/, true, 'https://console.aws.amazon.com/iam/home#/security_credentials'),
  R('aws-secret', 'AWS secret key', /aws.{0,20}secret.{0,20}[=:]\s*["']?([A-Za-z0-9/+]{40})(?![A-Za-z0-9/+=])/i, true, 'https://console.aws.amazon.com/iam/home#/security_credentials'),
  R('github', 'GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})/, true, 'https://github.com/settings/tokens'),
  R('gitlab', 'GitLab token', /\b(glpat-[\w-]{20,})/, true, 'https://gitlab.com/-/user_settings/personal_access_tokens'),
  R('npm', 'npm token', /\b(npm_[A-Za-z0-9]{36})\b/, true, 'https://www.npmjs.com/settings/~/tokens'),
  R('npmrc', 'Package registry token', /_authToken\s*=\s*["']?([A-Za-z0-9_\-=.+/]{16,})/, true, 'The registry account, under access tokens'),
  R('anthropic', 'Anthropic key', /\b(sk-ant-[\w-]{24,})/, true, 'https://platform.claude.com/settings/keys'),
  R('openai', 'OpenAI key', /\b(sk-(?:proj|svcacct|admin)-[\w-]{24,}|sk-[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20})/, true, 'https://platform.openai.com/api-keys'),
  R('openrouter', 'OpenRouter key', /\b(sk-or-v1-[0-9a-f]{40,})/, true, 'https://openrouter.ai/settings/keys'),
  R('ai-key', 'AI service key', /\b(gsk_[A-Za-z0-9]{40,}|hf_[A-Za-z0-9]{30,}|pplx-[A-Za-z0-9]{40,}|r8_[A-Za-z0-9]{36,}|xai-[A-Za-z0-9]{60,})\b/, true, 'The account of that AI service, under API keys'),
  R('stripe', 'Stripe live key', /\b((?:sk|rk)_live_[A-Za-z0-9]{16,})/, true, 'https://dashboard.stripe.com/apikeys'),
  R('stripe-test', 'Stripe test key', /\b((?:sk|rk)_test_[A-Za-z0-9]{16,})/, false, 'https://dashboard.stripe.com/test/apikeys'),
  R('webhook-secret', 'Webhook signing secret', /\b(whsec_[A-Za-z0-9+/=]{24,})/, true, 'The webhook page of that service'),
  R('google-oauth', 'Google sign-in secret', /\b(GOCSPX-[\w-]{20,})/, true, 'https://console.cloud.google.com/apis/credentials'),
  R('google', 'Google API key', /\b(AIza[0-9A-Za-z_-]{35})(?![\w-])/, false, 'https://console.cloud.google.com/apis/credentials'),
  R('slack', 'Slack token', /\b(xox[abeoprs]-[\w-]{12,}|xapp-\d-[\w-]{20,})/, true, 'https://api.slack.com/apps'),
  R('slack-webhook', 'Slack webhook', /(hooks\.slack\.com\/services\/T\w{6,}\/B\w{6,}\/\w{16,})/, true, 'https://api.slack.com/apps'),
  R('discord', 'Discord webhook', /(discord(?:app)?\.com\/api\/webhooks\/\d{15,}\/[\w-]{40,})/, true, 'The channel settings in Discord, under Integrations'),
  R('telegram', 'Telegram bot token', /\b(\d{8,10}:AA[\w-]{33})(?![\w-])/, true, 'https://t.me/BotFather, with /revoke'),
  R('email', 'Email service key', /\b(SG\.[\w-]{20,24}\.[\w-]{40,46}|xkeysib-[0-9a-f]{64}-\w{16}|re_[A-Za-z0-9]{8}_[A-Za-z0-9]{20,}|key-[0-9a-f]{32})(?![\w-])/, true, 'The account of that email service, under API keys'),
  R('supabase', 'Supabase secret key', /\b(sb_secret_[\w-]{20,})/, true, 'https://supabase.com/dashboard, project settings, API keys'),
  R('shopify', 'Shopify token', /\b(shp(?:at|ca|pa|ss)_[0-9a-f]{32})\b/, true, 'The Shopify admin, under Apps'),
  R('cloud', 'Hosting or tool token', /\b(dop_v1_[0-9a-f]{64}|nfp_[A-Za-z0-9]{36,}|lin_api_[A-Za-z0-9]{32,}|ntn_[A-Za-z0-9]{40,})\b/, true, 'The account of that service, under tokens'),
  R('jwt', 'Signed token (JWT)', /\b(eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{20,})/, false, 'Change the secret that signs these tokens'),
  R('url', 'Address with a password in it', /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|mssql|sqlserver|ftps?|sftp|smtps?|https?):\/\/[^\s:@/'"`<>]*:([^\s@/'"`<>]{3,})@[\w.[-]/i, true, 'Change the password of that database or service'),
  R('named', 'Password or key in the text', /(?:^|[^A-Za-z])[\w.-]*(?:secret|token|passw(?:or)?d|pwd|passphrase|api[_-]?key|apikey|private[_-]?key|access[_-]?key|auth[_-]?key|signing[_-]?key|encryption[_-]?key|credentials?)[\w.-]{0,24}["']?\s*(?:=>|:=|[=:])\s*(?:"([^"\n]{8,200})"|'([^'\n]{8,200})'|`([^`\n]{8,200})`)/i, false, 'The service this belongs to'),
];
// In a .env-like file values have no quotes.
const ENV_LINE = /^\s*(?:export\s+)?([A-Za-z_][\w.]*)\s*=\s*["']?([^"'\s#][^"'\n]*?)["']?\s*(?:#.*)?$/;
const SECRET_NAME = /secret|token|passw(?:or)?d|pwd|passphrase|api_?key|private_?key|access_?key|auth_?key|_key$|credential|dsn|salt/i;
const PUBLIC_NAME = /public|publishable|anon|client_?id|site_?key|key_?id$/i;
// One quick look before the real rules: most lines of code hold none of these words.
const QUICK = /PRIVATE KEY|AKIA|ASIA|gh[pousr]_|github_pat_|glpat-|npm_|sk-|gsk_|hf_|pplx-|r8_|xai-|[sr]k_(?:live|test)_|whsec_|GOCSPX|AIza|xox|xapp-|hooks\.slack|api\/webhooks|:AA|SG\.|xkeysib|re_|key-|sb_secret|shp|dop_v1|nfp_|lin_api|ntn_|eyJ|:\/\/|secret|token|passw|pwd|passphrase|api[_-]?key|(?:private|access|auth|signing|encryption)[_-]?key|credential/i;

const FAKE = /example|sample|dummy|placeholder|change.?me|replace.?(?:me|this|with)|your[_ -]|\byour|insert|todo|fixme|redacted|hidden|x{4,}|\*{3,}|\.{3}|…|•|^<.*>$|^\[.*\]$|0{6,}|1234567|abcdef(?:g|123)|lorem|foo.?bar|not[_-]?(?:a[_-])?(?:real|secret)|fake|mock|s3cr3t|^(?:my)?(?:secret|password|token|pass|admin|root|postgres|user|guest|test)[\d!_-]*$/i;
const CODE = /^\s*(?:\$\{|\$\(|\{\{|%\w|process\.env|import\.meta|os\.(?:environ|getenv)|env[.[(]|ENV\[|config[.[]|secrets?\.|vault:|op:\/\/|arn:|https?:\/\/[^\s:@]*$|\/[\w/.-]+$|\.\.?\/)|\$\{[^}]*\}|\s\w+\s\w+\s/;
const entropy = (s) => { const n = {}; for (const c of s) n[c] = (n[c] ?? 0) + 1; return -Object.values(n).reduce((t, k) => t + (k / s.length) * Math.log2(k / s.length), 0); };
const VENDOR = /(?:^|\/)(?:node_modules|vendor|third[_-]party|site-packages)\//;
const TESTS = /(?:^|\/)(?:tests?|__tests__|spec|specs|fixtures?|mocks?|__mocks__|examples?|docs?|samples?|e2e|stories)(?:\/|$)|\.(?:test|spec|stories)\.\w+$|\.(?:md|mdx|rst)$/i;
const ENV_FILE = /(?:^|\/)\.env(?:\.[\w.-]+)?$|(?:^|\/)[\w-]+\.env$/i;
const ENV_SAMPLE = /\.(?:example|sample|template|dist|defaults?|schema|tpl)$|example|sample/i;
export const inTests = (p) => TESTS.test(p) || VENDOR.test(p);
export const isEnvFile = (p) => ENV_FILE.test(p) && !ENV_SAMPLE.test(p.split('/').pop());

// Files that should never be in a repository, by name alone.
const FILES = [
  [/(?:^|\/)(?:id_rsa|id_dsa|id_ecdsa|id_ed25519)$/, 'SSH private key file'], [/\.(?:p12|pfx|jks|keystore|ppk|kdbx)$/i, 'Key store file'],
  [/(?:^|\/)(?:service[-_]?account[\w-]*|credentials|client_secret[\w.-]*)\.json$/i, 'Service account file'], [/(?:^|\/)\.(?:netrc|pgpass|htpasswd)$/, 'Password file'],
  [/\.tfstate(?:\.backup)?$/, 'Terraform state, which holds passwords'], [/(?:^|\/)\.aws\/credentials$/, 'AWS credentials file'],
];
export function secretFile(p) { if (isEnvFile(p)) return 'Environment file (.env)'; return FILES.find(([re]) => re.test(p))?.[1] ?? null; }

export const print = (v) => crypto.createHash('sha256').update(v).digest('hex').slice(0, 12);
// Enough to recognise your own key, never enough to use it: short values show nothing.
export function mask(v) {
  const kind = [/[a-z]/i.test(v) && 'letters', /\d/.test(v) && 'digits', /[^a-z\d]/i.test(v) && 'signs'].filter(Boolean).join(', ');
  const head = v.length >= 24 ? v.slice(0, 4) : '';
  return `${head}•••• (${v.length} characters: ${kind})`;
}

function jwtRole(v) { try { return JSON.parse(Buffer.from(v.split('.')[1], 'base64url').toString('utf8')).role ?? ''; } catch { return ''; } }
const looksReal = (v) => !FAKE.test(v) && !CODE.test(v);

// Every secret in one line: [{ rule, label, sure, value }]. The value stays inside this process.
export function scanLine(line, file = '') {
  if (line.length > 400_000) line = line.slice(0, 400_000);
  const out = []; const env = isEnvFile(file) || ENV_FILE.test(file);
  if (!env && !QUICK.test(line)) return out;
  const taken = [];
  const add = (r, value, sure = r.sure) => { if (taken.some((t) => t.includes(value) || value.includes(t))) return; taken.push(value); out.push({ rule: r.id, label: r.label, revoke: r.revoke, sure, value }); };
  for (const r of RULES) {
    if (r.id === 'named') continue;
    for (const m of line.matchAll(new RegExp(r.re.source, `${r.re.flags}g`))) {
      const v = m[1] ?? m[0];
      if (r.id === 'private-key') { add(r, `${file}\n${v}`, !inTests(file)); continue; }
      if (/EXAMPLE/.test(v) || (r.id !== 'jwt' && FAKE.test(r.id === 'url' ? v : v.slice(6)))) continue;
      if (r.id === 'url') { if (CODE.test(v)) continue; const local = /@(?:localhost|127\.|\[::1|db\b|postgres\b|mysql\b|redis\b|mongo\b)/i.test(line.slice(m.index)); add(r, v, !local && v.length >= 6 && !inTests(file)); continue; }
      if (r.id === 'jwt') { const role = jwtRole(v); if (role === 'anon') continue; add(role === 'service_role' ? { ...r, label: 'Supabase service key (full access)', revoke: RULES.find((x) => x.id === 'supabase').revoke } : r, v, role === 'service_role'); continue; }
      add(r, v, r.sure);
    }
  }
  const named = RULES.at(-1); if (VENDOR.test(file)) return out;
  if (env) {
    const m = line.match(ENV_LINE);
    if (m && SECRET_NAME.test(m[1]) && !PUBLIC_NAME.test(m[1]) && m[2].length >= 6 && looksReal(m[2])) add(named, m[2], isEnvFile(file) && m[2].length >= 12);
  }
  for (const m of line.matchAll(new RegExp(named.re.source, 'gi'))) {
    const v = m[1] ?? m[2] ?? m[3];
    // Words, labels and class names are not keys: a real one is mixed.
    if (!looksReal(v) || PUBLIC_NAME.test(m[0].slice(0, -v.length)) || !/\d/.test(v) || !/[a-z]/i.test(v) || /\s/.test(v) || entropy(v) < 2.8) continue;
    // A checksum next to a file name, as in an install list.
    if (/^[0-9a-f]{32,128}$/.test(v) && /\.\w{1,5}["']?\s*:\s*["'`]$/.test(m[0].slice(0, -v.length - 1))) continue;
    add(named, v, false);
  }
  return out;
}
