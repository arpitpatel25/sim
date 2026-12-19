import { createLogger } from '@sim/logger'
import { getErrorMessage } from '@sim/utils/errors'
import type { z } from 'zod'
import { DEFAULT_MAX_JSON_BODY_BYTES } from '@/lib/api/server/validation'
import { ReadAnyDocOperationError } from '@/lib/internal/readanydoc/errors'
import {
  readAnyDocExtractInputSchema,
  readAnyDocParseInputSchema,
} from '@/lib/internal/readanydoc/input'
import {
  executeReadAnyDocExtract,
  executeReadAnyDocParse,
} from '@/lib/internal/readanydoc/operations'
import type { InternalToolOperationHandler } from '@/lib/internal/tool-operations/types'

const logger = createLogger('ReadAnyDocToolExecution')

function validationResponse(error: z.ZodError): Response {
  return Response.json(
    {
      success: false,
      error: error.issues[0]?.message || 'Invalid request data',
      details: error.issues,
    },
    { status: 400 }
  )
}

export const executeReadAnyDocTool: InternalToolOperationHandler = async (request) => {
  request.signal?.throwIfAborted()
  if (request.toolId !== 'readanydoc_parse' && request.toolId !== 'readanydoc_extract') {
    return Response.json(
      { success: false, error: `Unsupported ReadAnyDoc tool: ${request.toolId}` },
      { status: 500 }
    )
  }
  let serialized: string
  try {
    serialized = JSON.stringify(request.input) ?? ''
  } catch {
    return Response.json({ success: false, error: 'Invalid request data' }, { status: 400 })
  }
  if (Buffer.byteLength(serialized, 'utf8') > DEFAULT_MAX_JSON_BODY_BYTES) {
    return Response.json(
      {
        success: false,
        error: `Request body exceeds the maximum allowed size of ${DEFAULT_MAX_JSON_BODY_BYTES} bytes`,
      },
      { status: 413 }
    )
  }
  const context = {
    headers: request.headers,
    requestId: request.requestId,
    signal: request.signal,
    userId: request.context.userId,
  }

  try {
    if (request.toolId === 'readanydoc_parse') {
      const parsed = readAnyDocParseInputSchema.safeParse(request.input)
      if (!parsed.success) return validationResponse(parsed.error)
      return Response.json(await executeReadAnyDocParse(parsed.data, context))
    }
    const parsed = readAnyDocExtractInputSchema.safeParse(request.input)
    if (!parsed.success) return validationResponse(parsed.error)
    return Response.json(await executeReadAnyDocExtract(parsed.data, context))
  } catch (error) {
    request.signal?.throwIfAborted()
    if (error instanceof ReadAnyDocOperationError) {
      return Response.json(error.body, { status: error.status })
    }
    const message = getErrorMessage(error, 'Internal server error')
    logger.error('ReadAnyDoc operation failed', {
      error: message,
      requestId: request.requestId,
      toolId: request.toolId,
    })
    return Response.json({ success: false, error: message }, { status: 500 })
  }
}
