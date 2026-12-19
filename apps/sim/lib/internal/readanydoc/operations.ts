import { createLogger } from '@sim/logger'
import { validateOpaqueModelInputProvenance } from '@/lib/execution/model-input-provenance'
import { postReadAnyDoc } from '@/lib/internal/readanydoc/client'
import { ReadAnyDocOperationError } from '@/lib/internal/readanydoc/errors'
import type { ReadAnyDocExtractInput, ReadAnyDocParseInput } from '@/lib/internal/readanydoc/input'
import { resolveFileInputToUrl } from '@/lib/uploads/utils/file.server'

const logger = createLogger('ReadAnyDocOperations')

export interface ReadAnyDocOperationContext {
  headers: Headers
  requestId: string
  signal?: AbortSignal
  userId?: string
}

/** Checks the caller and turns the uploaded file or URL into a URL the server can download. */
async function resolveDocumentUrl(
  input: ReadAnyDocParseInput | ReadAnyDocExtractInput,
  context: ReadAnyDocOperationContext
): Promise<string> {
  context.signal?.throwIfAborted()
  if (!context.userId) {
    throw new ReadAnyDocOperationError(401, { success: false, error: 'Unauthorized' })
  }
  const provenance = validateOpaqueModelInputProvenance({
    headers: context.headers,
    payload: input,
    isInternalRequest: true,
  })
  if (!provenance.success) {
    throw new ReadAnyDocOperationError(provenance.status, {
      success: false,
      error: provenance.error,
    })
  }

  const resolution = await resolveFileInputToUrl({
    file: input.file,
    filePath: input.filePath,
    userId: context.userId,
    requestId: context.requestId,
    logger,
    modelEgress: true,
  })
  context.signal?.throwIfAborted()
  if (resolution.error) {
    throw new ReadAnyDocOperationError(resolution.error.status, {
      success: false,
      error: resolution.error.message,
    })
  }
  if (!resolution.fileUrl) {
    throw new ReadAnyDocOperationError(400, { success: false, error: 'File input is required' })
  }
  return resolution.fileUrl
}

/** POST /parse: the document as Markdown chunks and blocks, each with page and box. */
export async function executeReadAnyDocParse(
  input: ReadAnyDocParseInput,
  context: ReadAnyDocOperationContext
): Promise<{ success: true; output: unknown }> {
  const fileUrl = await resolveDocumentUrl(input, context)
  const body: Record<string, unknown> = { input: fileUrl }
  if (input.pages?.length) body.settings = { page_range: input.pages }
  if (input.tableOutputFormat) {
    body.formatting = { table_output_format: input.tableOutputFormat }
  }
  const output = await postReadAnyDoc(
    input.domain,
    input.accessToken,
    'parse',
    body,
    context.signal
  )
  return { success: true, output }
}

/** POST /extract: fields matching a JSON schema, optionally with a citation per value. */
export async function executeReadAnyDocExtract(
  input: ReadAnyDocExtractInput,
  context: ReadAnyDocOperationContext
): Promise<{ success: true; output: unknown }> {
  const fileUrl = await resolveDocumentUrl(input, context)
  const instructions: Record<string, unknown> = { schema: input.schema }
  if (input.systemPrompt) instructions.system_prompt = input.systemPrompt
  const body: Record<string, unknown> = { input: fileUrl, instructions }
  const settings: Record<string, unknown> = {}
  if (input.pages?.length) settings.page_range = input.pages
  if (input.citations) settings.citations = { enabled: true }
  if (Object.keys(settings).length) body.settings = settings
  const output = await postReadAnyDoc(
    input.domain,
    input.accessToken,
    'extract',
    body,
    context.signal
  )
  return { success: true, output }
}
