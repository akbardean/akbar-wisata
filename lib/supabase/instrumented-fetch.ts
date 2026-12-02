import "server-only";

/**
 * Pembungkus `fetch` untuk Supabase.
 *
 * Hanya di mode development: mencatat query yang lebih lambat dari 500 ms
 * agar bottleneck mudah ditemukan tanpa profiling tambahan.
 *
 * Yang dicatat hanya metode + path (tanpa query string, tanpa header,
 * tanpa body) sehingga tidak ada key/token/data pribadi yang tercetak.
 */

const SLOW_QUERY_MS = 500;

function isDev(): boolean {
  return process.env.NODE_ENV === "development";
}

function describeRequest(
  input: RequestInfo | URL,
  init?: RequestInit,
): string {
  let method = init?.method ?? "GET";
  let url: string;

  if (input instanceof Request) {
    method = input.method;
    url = input.url;
  } else if (input instanceof URL) {
    url = input.toString();
  } else {
    url = input;
  }

  try {
    return `${method} ${new URL(url).pathname}`;
  } catch {
    return method;
  }
}

export function createInstrumentedFetch(): typeof fetch {
  return async function instrumentedFetch(input, init) {
    const enabled = isDev();
    const startedAt = enabled ? performance.now() : 0;

    try {
      return await fetch(input, init);
    } finally {
      if (enabled) {
        const duration = performance.now() - startedAt;
        if (duration > SLOW_QUERY_MS) {
          console.warn(
            `[supabase] ${Math.round(duration)}ms ${describeRequest(input, init)}`,
          );
        }
      }
    }
  };
}
