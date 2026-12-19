import type { RawFileInput } from '@/lib/uploads/utils/file'
import type { ToolResponse } from '@/tools/types'

/** Fields every ReadAnyDoc tool takes: the saved credential's key and server, and the document. */
interface ReadAnyDocBaseInput {
  /** READANYDOC_API_KEY of the server, filled from the selected credential */
  accessToken: string
  /** Base URL of the ReadAnyDoc server, filled from the selected credential */
  domain: string
  /** URL of the document, or an internal path of an uploaded file */
  filePath?: string
  file?: RawFileInput
  fileUpload?: RawFileInput
  /** Pages to read (1-indexed) */
  pages?: number[]
}

export interface ReadAnyDocParseInput extends ReadAnyDocBaseInput {
  tableOutputFormat?: 'html' | 'md'
}

export interface ReadAnyDocExtractInput extends ReadAnyDocBaseInput {
  /** JSON schema of the fields to extract */
  schema: Record<string, unknown> | string
  systemPrompt?: string
  citations?: boolean
}

export interface ReadAnyDocParseOutput extends ToolResponse {
  output: {
    job_id: string
    duration: number
    usage: Record<string, unknown> | null
    result: Record<string, unknown>
  }
}

export interface ReadAnyDocExtractOutput extends ToolResponse {
  output: {
    job_id: string
    duration: number
    usage: Record<string, unknown> | null
    /** One object in the schema's shape; with citations on, each value is { value, citations } */
    result: unknown
    warnings: string[]
  }
}
