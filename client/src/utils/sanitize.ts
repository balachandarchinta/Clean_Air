const SCRIPT_STYLE_BLOCKS = /<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi;
const HTML_TAGS = /<\/?[^>]+(>|$)/g;
const DANGEROUS_SCHEMES = /\b(?:javascript|vbscript|data)\s*:/gi;
const EVENT_HANDLERS = /\bon[a-z]+\s*=/gi;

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

/**
 * Client-side defense-in-depth plain-text sanitizer (mirrors server sanitization).
 */
export function sanitizeText(input: string, maxLength = 500): string {
  return stripControlChars(input)
    .replace(SCRIPT_STYLE_BLOCKS, ' ')
    .replace(HTML_TAGS, ' ')
    .replace(DANGEROUS_SCHEMES, '')
    .replace(EVENT_HANDLERS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Ensures external partner URLs only allow HTTPS links.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
