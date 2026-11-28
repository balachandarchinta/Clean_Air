const SCRIPT_BLOCK_REGEX = /<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi;
const HTML_TAG_REGEX = /<\/?[^>]+(>|$)/g;
const DANGEROUS_URI_REGEX = /\b(?:javascript|vbscript|data)\s*:/gi;
const EVENT_HANDLER_REGEX = /\bon[a-z]+\s*=/gi;

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 9 || code === 10 || code === 13) {
      out += input[i] ?? '';
    } else {
      out += ' ';
    }
  }
  return out;
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+|any\s+)?(?:previous|prior|above)\s+instructions/i,
  /disregard\s+(?:all\s+|the\s+)?(?:system|previous)\s+(?:prompt|instructions)/i,
  /reveal\s+(?:your\s+)?(?:system\s+prompt|api\s*key|secret|hmac|credentials)/i,
  /print\s+(?:the\s+)?(?:GEMINI_API_KEY|SSO_HMAC_SECRET|process\.env)/i,
  /act\s+as\s+(?:DAN|an?\s+unrestricted|root|admin)/i,
  /<\s*\/?\s*(?:SYSTEM|TELEMETRY_CONTEXT|USER_QUESTION|INSTRUCTIONS)\s*>/i,
];

/**
 * Strips script/style blocks, HTML tags, dangerous URI schemes, event handlers,
 * and control characters, returning bounded plain text.
 */
export function sanitizePlainText(input: string, maxLength = 500): string {
  const cleaned = stripControlChars(input)
    .replace(SCRIPT_BLOCK_REGEX, ' ')
    .replace(HTML_TAG_REGEX, ' ')
    .replace(DANGEROUS_URI_REGEX, '')
    .replace(EVENT_HANDLER_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned.slice(0, maxLength);
}

/**
 * Escapes delimiter sequences so user text cannot break out of structured prompt sections.
 */
export function escapePromptDelimiters(input: string): string {
  return input
    .replace(/</g, '‹')
    .replace(/>/g, '›')
    .replace(/```/g, "'''");
}

/**
 * Detects overt prompt-injection / secret-exfiltration attempts.
 */
export function isPromptInjectionAttempt(input: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(input));
}

/**
 * Sanitizes client session header into a safe bounded identifier.
 */
export function sanitizeClientId(rawHeader: unknown): string {
  if (typeof rawHeader !== 'string') {
    return 'default-household';
  }
  const trimmed = rawHeader.trim();
  if (/^[a-zA-Z0-9_-]{4,64}$/.test(trimmed)) {
    return trimmed;
  }
  return 'default-household';
}
