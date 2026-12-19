import {
  buildReadAnyDocDocumentInput,
  READANYDOC_AUTH_PARAMS,
  READANYDOC_DOCUMENT_PARAMS,
  READANYDOC_OAUTH,
} from '@/tools/readanydoc/shared'
import type { ReadAnyDocParseInput, ReadAnyDocParseOutput } from '@/tools/readanydoc/types'
import type { InternalToolConfig } from '@/tools/types'

export const readAnyDocParseTool: InternalToolConfig<ReadAnyDocParseInput, ReadAnyDocParseOutput> =
  {
    id: 'readanydoc_parse',
    name: 'ReadAnyDoc Parse',
    description:
      'Read a document on your own ReadAnyDoc server into Markdown chunks and blocks, each with its page and position',
    version: '1.0.0',
    effect: 'write',
    oauth: READANYDOC_OAUTH,

    params: {
      ...READANYDOC_AUTH_PARAMS,
      ...READANYDOC_DOCUMENT_PARAMS,
      tableOutputFormat: {
        type: 'string',
        required: false,
        visibility: 'user-or-llm',
        description:
          'Table output format (`md` for Markdown or `html` for HTML). Defaults to `md`.',
      },
    },

    operation: {
      input: (params) => {
        const body = buildReadAnyDocDocumentInput(params)
        if (params.tableOutputFormat && ['html', 'md'].includes(params.tableOutputFormat)) {
          body.tableOutputFormat = params.tableOutputFormat
        }
        return body
      },
    },

    transformResponse: async (response) => {
      const data = await response.json()
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid response format from ReadAnyDoc server')
      }
      const parsed = data.output ?? data
      return {
        success: true,
        output: {
          job_id: parsed.job_id,
          duration: parsed.duration,
          usage: parsed.usage ?? null,
          result: parsed.result,
        },
      }
    },

    outputs: {
      job_id: { type: 'string', description: 'Identifier of the parse job on your server' },
      duration: { type: 'number', description: 'Processing time in seconds' },
      usage: { type: 'json', description: 'Pages and credits used', optional: true },
      result: {
        type: 'json',
        description:
          'Parsed document: chunks with Markdown content and blocks with page and bounding box',
      },
    },
  }
