import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const distDir = join(process.cwd(), 'client', 'dist');

const FORBIDDEN_PATTERNS = [
  { name: 'GEMINI_API_KEY', regex: /GEMINI_API_KEY/ },
  { name: 'SSO_HMAC_SECRET', regex: /SSO_HMAC_SECRET/ },
  { name: 'Google API key literal', regex: /AIza[0-9A-Za-z_-]{35}/ },
  { name: 'Private key block', regex: /-----BEGIN [A-Z ]+PRIVATE KEY-----/ },
  { name: 'Default secret string', regex: /replace-with-strong-random-32-byte-secret/ },
  { name: 'Dev fallback HMAC secret', regex: /cleanair-dev-hmac-secret-do-not-use-in-prod/ },
];

function walk(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walk(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

const files = walk(distDir);
const findings = [];

for (const file of files) {
  const content = readFileSync(file, 'utf8');
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.regex.test(content)) {
      findings.push({ file, pattern: pattern.name });
    }
  }
}

if (findings.length > 0) {
  console.error('Secret scan FAILED. Found forbidden patterns in client/dist:');
  for (const f of findings) {
    console.error(` - ${f.pattern} in ${f.file}`);
  }
  process.exit(1);
}

console.log(
  `Secret scan PASSED across ${files.length} built frontend artifact(s). Zero secrets found.`
);
