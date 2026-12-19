/** The bearer header a ReadAnyDoc server checks against its READANYDOC_API_KEY. */
export function readAnyDocAuthHeaders(apiKey: string): Record<string, string> {
  return { Authorization: `Bearer ${apiKey}` }
}
