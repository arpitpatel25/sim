import { toError } from '@sim/utils/errors'
import { isInternalFileUrl } from '@/lib/uploads/utils/file'
import type { ReadAnyDocParseInput } from '@/tools/readanydoc/types'
import type { ToolConfig } from '@/tools/types'

/** A saved ReadAnyDoc credential binds both the key and the server it was checked against. */
export const READANYDOC_OAUTH = {
  required: true,
  provider: 'readanydoc',
  credentialKind: 'service-account',
  authoritativeParams: ['domain'],
} as const

export const READANYDOC_AUTH_PARAMS = {
  accessToken: {
    type: 'string',
    required: true,
    visibility: 'hidden',
    description: 'READANYDOC_API_KEY resolved from the selected ReadAnyDoc credential',
  },
  domain: {
    type: 'string',
    required: true,
    visibility: 'hidden',
    description: 'ReadAnyDoc server URL bound to the selected credential',
  },
} as const satisfies ToolConfig['params']

export const READANYDOC_DOCUMENT_PARAMS = {
  filePath: {
    type: 'string',
    required: false,
    visibility: 'user-only',
    description: 'URL of the document to read',
  },
  file: {
    type: 'file',
    required: false,
    visibility: 'user-only',
    description: 'Document to read (PDF, image, DOCX, XLSX, PPTX and more)',
  },
  fileUpload: {
    type: 'object',
    required: false,
    visibility: 'hidden',
    description: 'File upload data from file-upload component',
  },
  pages: {
    type: 'array',
    required: false,
    visibility: 'user-only',
    description: 'Pages to read (1-indexed page numbers)',
  },
} as const satisfies ToolConfig['params']

/** Builds the auth, document and page fields every ReadAnyDoc operation sends. */
export function buildReadAnyDocDocumentInput(
  params: Omit<ReadAnyDocParseInput, 'tableOutputFormat'>
): Record<string, unknown> {
  if (!params || typeof params !== 'object') {
    throw new Error('Invalid parameters: Parameters must be provided as an object')
  }
  const body: Record<string, unknown> = {
    accessToken: params.accessToken,
    domain: params.domain,
  }
  const fileInput = params.file && typeof params.file === 'object' ? params.file : params.fileUpload
  const filePath = typeof params.filePath === 'string' ? params.filePath.trim() : ''

  if (filePath && filePath !== 'null') {
    if (filePath.startsWith('/')) {
      if (!isInternalFileUrl(filePath)) {
        throw new Error('Invalid file path. Only uploaded files are supported for internal paths.')
      }
      body.filePath = filePath
    } else {
      let url: URL
      try {
        url = new URL(filePath)
      } catch (error) {
        throw new Error(`Invalid URL format: ${toError(error).message}`)
      }
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error(`Invalid protocol: ${url.protocol}. URL must use HTTP or HTTPS protocol`)
      }
      body.filePath = url.toString()
    }
  } else if (fileInput && typeof fileInput === 'object') {
    body.file = fileInput
  } else {
    throw new Error('Missing file input: Please provide a document URL or upload a file')
  }

  if (Array.isArray(params.pages)) {
    const pages = params.pages.filter(
      (page) => typeof page === 'number' && Number.isInteger(page) && page >= 1
    )
    if (pages.length > 0) body.pages = pages
  }
  return body
}
