import { normalizeHttpBaseUrl } from '@/lib/core/security/input-validation'
import {
  MAX_JSON_API_RESPONSE_BYTES,
  secureFetchWithPinnedIP,
  validateUrlWithDNS,
} from '@/lib/core/security/input-validation.server'
import { ReadAnyDocOperationError } from '@/lib/internal/readanydoc/errors'

/** Normalizes a user's ReadAnyDoc server URL to the base the API routes hang off. */
export function normalizeReadAnyDocServerUrl(raw: string | undefined): string {
  try {
    return normalizeHttpBaseUrl(raw)
  } catch (error) {
    throw new ReadAnyDocOperationError(400, {
      success: false,
      error: `Invalid ReadAnyDoc server URL: ${error instanceof Error ? error.message : String(error)}`,
    })
  }
}

/** The bearer header a ReadAnyDoc server checks against its READANYDOC_API_KEY. */
export function readAnyDocAuthHeaders(apiKey: string): Record<string, string> {
  return { Authorization: `Bearer ${apiKey}` }
}

/**
 * Sends one bounded, DNS-pinned JSON POST to a user-chosen ReadAnyDoc server (its
 * Reducto-compatible v3 API) and returns the parsed JSON body.
 */
export async function postReadAnyDoc(
  serverUrl: string,
  apiKey: string,
  route: 'parse' | 'extract',
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<unknown> {
  signal?.throwIfAborted()
  const url = `${normalizeReadAnyDocServerUrl(serverUrl)}/${route}`
  const validation = await validateUrlWithDNS(url, 'serverUrl', 'selfHostedService')
  signal?.throwIfAborted()
  if (!validation.isValid) {
    throw new ReadAnyDocOperationError(400, {
      success: false,
      error: `Invalid ReadAnyDoc server URL: ${validation.error}`,
    })
  }

  const response = await secureFetchWithPinnedIP(url, validation.resolvedIP, {
    method: 'POST',
    headers: {
      ...readAnyDocAuthHeaders(apiKey),
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    profile: 'selfHostedService',
    maxRedirects: 0,
    maxResponseBytes: MAX_JSON_API_RESPONSE_BYTES,
    signal,
  })
  signal?.throwIfAborted()

  const text = await response.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!response.ok) {
    const detail =
      data && typeof data === 'object' && 'detail' in data && typeof data.detail === 'string'
        ? data.detail
        : response.statusText
    throw new ReadAnyDocOperationError(response.status, {
      success: false,
      error: `ReadAnyDoc API error (${response.status}): ${detail}`,
    })
  }
  if (!data || typeof data !== 'object') {
    throw new ReadAnyDocOperationError(502, {
      success: false,
      error: 'ReadAnyDoc server returned a response that is not a JSON object',
    })
  }
  return data
}
