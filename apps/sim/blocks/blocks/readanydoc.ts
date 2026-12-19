import { ReadAnyDocIcon } from '@/components/icons'
import {
  AuthMode,
  type BlockConfig,
  type BlockMeta,
  type BlockToolParams,
  IntegrationType,
} from '@/blocks/types'
import { mapperOperation, normalizeFileInput, parseOptionalBooleanInput } from '@/blocks/utils'

const PARSE = 'readanydoc_parse'
const EXTRACT = 'readanydoc_extract'
const DOCUMENT_FIELD = ['fileUpload', 'fileReference'] as const

/**
 * Page numbers from the canvas's comma-separated text, or the array an Agent tool call sends.
 * Returns `undefined` when no page is given.
 */
function parsePages(value: unknown): number[] | undefined {
  const entries = Array.isArray(value)
    ? value.map((page) => String(page).trim())
    : typeof value === 'string' || typeof value === 'number'
      ? String(value)
          .split(',')
          .map((page) => page.trim())
      : []
  const pages = entries
    .filter((page) => page.length > 0)
    .map((page) => {
      const num = Number.parseInt(page, 10)
      if (Number.isNaN(num) || num < 1) {
        throw new Error(`Page number format error: Invalid page number: ${page}`)
      }
      return num
    })
  return pages.length > 0 ? pages : undefined
}

function readAnyDocToolParams(params: BlockToolParams, operation: string) {
  const parameters: Record<string, unknown> = {}
  const fileInput = normalizeFileInput(params.file, { single: true })
  if (!fileInput) {
    throw new Error('Document file is required')
  }
  parameters.file = fileInput

  const pages = parsePages(params.pages)
  if (pages) parameters.pages = pages

  if (operation === PARSE) {
    if (params.tableOutputFormat) parameters.tableOutputFormat = params.tableOutputFormat
    return parameters
  }

  if (!params.schema) {
    throw new Error('A JSON schema of the fields to extract is required')
  }
  parameters.schema = params.schema
  if (typeof params.systemPrompt === 'string' && params.systemPrompt.trim()) {
    parameters.systemPrompt = params.systemPrompt.trim()
  }
  const citations = parseOptionalBooleanInput(params.citations)
  if (citations !== undefined) parameters.citations = citations
  return parameters
}

export const ReadAnyDocBlock: BlockConfig = {
  type: 'readanydoc',
  name: 'ReadAnyDoc',
  description: 'Parse documents and extract fields on your own ReadAnyDoc server',
  authMode: AuthMode.OAuth,
  longDescription:
    'Read PDFs, scans, photos and Office files on a ReadAnyDoc server you run (open source, Apache-2.0, Reducto-compatible API). Parse returns Markdown chunks and blocks with the page and position of each; Extract returns the fields of a JSON schema, optionally with a citation for every value.',
  docsLink: 'https://docs.sim.ai/integrations/readanydoc',
  category: 'tools',
  integrationType: IntegrationType.AI,
  bgColor: '#E8F3EE',
  icon: ReadAnyDocIcon,
  canvasPresentation: {
    defaultTitle: 'ReadAnyDoc',
    sentences: {
      byOperation: {
        readanydoc_parse: [
          { text: 'Parse', field: DOCUMENT_FIELD, core: true },
          { text: ', pages', field: 'pages' },
          { text: ', with tables as', field: 'tableOutputFormat' },
        ],
        readanydoc_extract: [
          { text: 'Extract', field: 'schema', core: true },
          { text: 'from', field: DOCUMENT_FIELD, core: true },
          { text: ', pages', field: 'pages' },
        ],
      },
    },
  },
  subBlocks: [
    {
      id: 'operation',
      title: 'Operation',
      type: 'dropdown',
      options: [
        { label: 'Parse Document', id: 'readanydoc_parse' },
        { label: 'Extract Fields', id: 'readanydoc_extract' },
      ],
      value: () => 'readanydoc_parse',
    },
    {
      id: 'credential',
      title: 'ReadAnyDoc Server',
      type: 'oauth-input',
      serviceId: 'readanydoc',
      credentialKind: 'service-account',
      canonicalParamId: 'oauthCredential',
      mode: 'basic',
      placeholder: 'Select ReadAnyDoc credential',
      required: true,
    },
    {
      id: 'manualCredential',
      title: 'ReadAnyDoc Server',
      type: 'short-input',
      canonicalParamId: 'oauthCredential',
      mode: 'advanced',
      placeholder: 'Enter credential ID',
      required: true,
    },
    {
      id: 'fileUpload',
      title: 'Document',
      type: 'file-upload',
      canonicalParamId: 'file',
      acceptedTypes:
        'application/pdf,image/*,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation',
      placeholder: 'Upload a PDF, image or Office file',
      mode: 'basic',
      maxSize: 50,
      required: true,
    },
    {
      id: 'fileReference',
      title: 'Document',
      type: 'short-input',
      canonicalParamId: 'file',
      placeholder: 'File reference',
      mode: 'advanced',
      required: true,
    },
    {
      id: 'schema',
      title: 'Schema',
      type: 'code',
      language: 'json',
      placeholder: '{"type": "object", "properties": {"total": {"type": "number"}}}',
      condition: { field: 'operation', value: EXTRACT },
      required: { field: 'operation', value: EXTRACT },
    },
    {
      id: 'systemPrompt',
      title: 'Instructions',
      type: 'long-input',
      placeholder: 'Optional: extra instructions, e.g. "write dates as YYYY-MM-DD"',
      condition: { field: 'operation', value: EXTRACT },
      mode: 'advanced',
    },
    {
      id: 'citations',
      title: 'Citations',
      type: 'switch',
      condition: { field: 'operation', value: EXTRACT },
    },
    {
      id: 'pages',
      title: 'Specific Pages',
      type: 'short-input',
      placeholder: 'e.g. 1,2,3 (1-indexed, leave empty for all)',
    },
    {
      id: 'tableOutputFormat',
      title: 'Table Format',
      type: 'dropdown',
      options: [
        { id: 'md', label: 'Markdown' },
        { id: 'html', label: 'HTML' },
      ],
      condition: { field: 'operation', value: PARSE },
    },
  ],
  tools: {
    access: ['readanydoc_parse', 'readanydoc_extract'],
    config: {
      tool: (params) => params.operation,
      params: (params, context) =>
        readAnyDocToolParams(params, mapperOperation(params, context) || PARSE),
    },
  },
  inputs: {
    operation: { type: 'string', description: 'Operation to perform' },
    oauthCredential: { type: 'string', description: 'Saved ReadAnyDoc server credential ID' },
    file: { type: 'json', description: 'Document (file upload or file reference)' },
    pages: { type: 'string', description: 'Page selection' },
    tableOutputFormat: { type: 'string', description: 'Table output format' },
    schema: { type: 'json', description: 'JSON Schema of the fields to extract' },
    systemPrompt: { type: 'string', description: 'Extra extraction instructions' },
    citations: { type: 'boolean', description: 'Return a citation for every value' },
  },
  outputs: {
    job_id: { type: 'string', description: 'Identifier of the job on your server' },
    duration: { type: 'number', description: 'Processing time in seconds' },
    usage: { type: 'json', description: 'Pages and credits or fields used' },
    result: {
      type: 'json',
      description:
        'Parse: chunks with Markdown content and blocks with page and bounding box. Extract: the fields in your schema, each { value, citations } when citations are on',
    },
    warnings: {
      type: 'array',
      description: 'Extract: required fields that came back empty and printed values left out',
    },
  },
}

export const ReadAnyDocBlockMeta = {
  tags: ['document-processing', 'ocr'],
  url: 'https://readanydoc.com',
  templates: [
    {
      icon: ReadAnyDocIcon,
      title: 'ReadAnyDoc invoice extractor with citations',
      prompt:
        'Build a workflow that sends each uploaded invoice to my ReadAnyDoc server, extracts vendor, invoice number, line items and total with citations, writes them to a table, and flags any invoice whose line items do not add up to the total.',
      modules: ['files', 'tables', 'agent', 'workflows'],
      category: 'operations',
      tags: ['finance', 'automation'],
    },
    {
      icon: ReadAnyDocIcon,
      title: 'ReadAnyDoc + knowledge base loader',
      prompt:
        'Create a workflow that parses every PDF in a Drive folder on my ReadAnyDoc server and upserts the Markdown chunks into a knowledge base with their page numbers as metadata.',
      modules: ['knowledge-base', 'files', 'agent', 'workflows'],
      category: 'operations',
      tags: ['enterprise', 'sync'],
      alsoIntegrations: ['google_drive'],
    },
  ],
  skills: [
    {
      name: 'extract-cited-fields',
      description:
        'Pull schema fields out of a document with the page and position of every value.',
      content:
        '# Extract Cited Fields\n\nRead a document on a self-hosted ReadAnyDoc server and return the fields of a schema.\n\n## Steps\n1. Pass the document and a JSON schema of the fields you need.\n2. Turn on citations to get each value as { value, citations } with its page and bounding box.\n3. Check the warnings list for required fields that came back empty.\n4. Write the values downstream, keeping the citation so a reviewer can find each one on the page.\n\n## Output\nReturn the extracted record and any warnings. Flag fields with no citation.',
    },
  ],
} as const satisfies BlockMeta
