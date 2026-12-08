/**
 * Validates outbound webhook URLs and guards against SSRF targeting
 * localhost, loopback, link-local metadata endpoints, and private RFC1918 networks.
 */
export function validateSafeWebhookUrl(
  rawUrl: string,
  options?: { allowedHosts?: string[] },
): { valid: boolean; error?: string } {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, error: 'URL is required.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: 'Must be a valid URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only HTTPS URLs are allowed for outbound webhooks.' };
  }

  const host = parsed.hostname.toLowerCase();

  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { valid: false, error: 'Localhost and internal hostnames are blocked for security.' };
  }

  if (isPrivateIpv4(host) || isPrivateOrMappedIpv6(host)) {
    return { valid: false, error: 'Private and link-local IP addresses are blocked (SSRF protection).' };
  }

  if (options?.allowedHosts && options.allowedHosts.length > 0) {
    const hostAllowed = options.allowedHosts.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
    if (!hostAllowed) {
      return {
        valid: false,
        error: `Host must be one of: ${options.allowedHosts.join(', ')}.`,
      };
    }
  }

  return { valid: true };
}

function isPrivateIpv4(host: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return false;

  const octets = match.slice(1).map((n) => Number(n));
  if (octets.some((n) => n < 0 || n > 255)) return true;

  const [a, b] = octets;
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT (RFC 6598)
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 cloud metadata / link-local
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 0) return true;
  return false;
}

/**
 * Validates that an optional external link (e.g. simulated event URL) uses only http: or https:.
 */
export function validateHttpUrl(rawUrl: string): { valid: boolean; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: 'Event URL must be a valid http(s) URL.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Event URL must use http:// or https://.' };
  }
  return { valid: true };
}

function isPrivateOrMappedIpv6(host: string): boolean {
  const unbracketed = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
  if (!unbracketed.includes(':')) return false;

  const lower = unbracketed.toLowerCase();
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
  // Block IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (lower.startsWith('::ffff:')) return true;
  return false;
}
