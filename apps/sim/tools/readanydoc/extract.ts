import { getErrorMessage } from '@sim/utils/errors'
import {
  buildReadAnyDocDocumentInput,
  READANYDOC_AUTH_PARAMS,
  READANYDOC_DOCUMENT_PARAMS,
  READANYDOC_OAUTH,
} from '@/tools/readanydoc/shared'
import type { ReadAnyDocExtractInput, ReadAnyDocExtractOutput } from '@/tools/readanydoc/types'
import type { InternalToolConfig } from '@/tools/types'

function parseSchema(schema: ReadAnyDocExtractInput['schema']): Record<string, unknown> {
  const value = typeof schema === 'string' ? JSON.parse(schema) : schema
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Schema must be a JSON object (a JSON Schema describing the fields to extract)')
  }
  return value as Record<string, unknown>
}

export const readAnyDocExtractTool: InternalToolConfig<
  ReadAnyDocExtractInput,
  ReadAnyDocExtractOutput
> = {
  id: 'readanydoc_extract',
  name: 'ReadAnyDoc Extract',
  description:
    'Pull the fields of a JSON schema out of a document on your own ReadAnyDoc server, optionally with the page and position of every value',
  version: '1.0.0',
  effect: 'write',
  oauth: READANYDOC_OAUTH,

  params: {
    ...READANYDOC_AUTH_PARAMS,
    ...READANYDOC_DOCUMENT_PARAMS,
    schema: {
      type: 'json',
      required: true,
      visibility: 'user-or-llm',
      description: 'JSON Schema of the fields to extract',
    },
    systemPrompt: {
      type: 'string',
      required: false,
      visibility: 'user-or-llm',
      description: 'Extra instructions for the extraction',
    },
    citations: {
      type: 'boolean',
      required: false,
      visibility: 'user-only',
      description: 'Return each value as { value, citations } with its page and bounding box',
    },
  },

  operation: {
    input: (params) => {
      const body = buildReadAnyDocDocumentInput(params)
      try {
        body.schema = parseSchema(params.schema)
      } catch (error) {
        throw new Error(`Invalid schema: ${getErrorMessage(error, String(error))}`)
      }
      if (typeof params.systemPrompt === 'string' && params.systemPrompt.trim()) {
        body.systemPrompt = params.systemPrompt.trim()
      }
      if (params.citations === true) body.citations = true
      return body
    },
  },

  transformResponse: async (response) => {
    const data = await response.json()
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid response format from ReadAnyDoc server')
    }
    const extracted = data.output ?? data
    const result = Array.isArray(extracted.result) ? extracted.result[0] : extracted.result
    return {
      success: true,
      output: {
        job_id: extracted.job_id,
        duration: extracted.duration,
        usage: extracted.usage ?? null,
        result: result ?? null,
        warnings: Array.isArray(extracted.warnings) ? extracted.warnings : [],
      },
    }
  },

  outputs: {
    job_id: { type: 'string', description: 'Identifier of the extract job on your server' },
    duration: { type: 'number', description: 'Processing time in seconds' },
    usage: { type: 'json', description: 'Pages and fields returned', optional: true },
    result: {
      type: 'json',
      description:
        'Extracted fields in the schema shape; with citations on, each value is { value, citations }',
    },
    warnings: {
      type: 'array',
      description: 'Required fields that came back empty and printed values the output left out',
    },
  },
}
