/** Escape untrusted text before interpolating into printable HTML windows. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Neutralize spreadsheet formula triggers (CWE-1236) and properly RFC-4180 quote CSV cells. */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (str.length > 0) {
    const first = str[0];
    if (first === "=" || first === "+" || first === "@" || first === "\t" || first === "\r") {
      str = `'${str}`;
    } else if (first === "-" && !/^-\d+(?:\.\d+)?$/.test(str)) {
      str = `'${str}`;
    }
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/** Restrict post-login redirect targets strictly to local same-origin paths. */
export function sanitizeInternalRedirect(raw: string | null | undefined, fallback = "/overview"): string {
  const candidate = (raw || "").trim();
  if (!candidate) return fallback;
  if (!candidate.startsWith("/")) return fallback;
  if (candidate.startsWith("//") || candidate.startsWith("/\\")) return fallback;
  if (/[\r\n\0]/.test(candidate)) return fallback;
  if (candidate.startsWith("/login")) return fallback;
  return candidate;
}

/** Allow only http(s) URLs before binding untrusted DB values to href attributes (blocks javascript:/data: XSS). */
export function sanitizeExternalUrl(raw: string | null | undefined, fallback = "#"): string {
  const candidate = (raw || "").trim();
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate, "https://www.vorwik.com");
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      // Reject relative paths if input wasn't explicitly http(s) unless fallback desired
      if (!/^https?:\/\//i.test(candidate)) {
        return fallback;
      }
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}
