import { jsonResponse } from '@sim/testing'
import {
  fileUtilsServerMock,
  fileUtilsServerMockFns,
} from '@sim/testing/mocks/file-utils-server.mock'
import {
  inputValidationMock,
  inputValidationMockFns,
} from '@sim/testing/mocks/input-validation.mock'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/uploads/utils/file.server', () => fileUtilsServerMock)
vi.mock('@/lib/core/security/input-validation.server', () => inputValidationMock)

const { mockResolveFileInputToUrl } = fileUtilsServerMockFns
const { mockSecureFetchWithPinnedIP, mockValidateUrlWithDNS } = inputValidationMockFns

import { ReadAnyDocOperationError } from '@/lib/internal/readanydoc/errors'
import {
  executeReadAnyDocExtract,
  executeReadAnyDocParse,
} from '@/lib/internal/readanydoc/operations'

const context = { headers: new Headers(), requestId: 'req-1', userId: 'user-1' }
const auth = { accessToken: 'rad-key', domain: 'https://docs.example.com/' }

describe('ReadAnyDoc operations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockResolveFileInputToUrl.mockResolvedValue({ fileUrl: 'https://files.example.com/doc.pdf' })
    mockValidateUrlWithDNS.mockResolvedValue({ isValid: true, resolvedIP: '203.0.113.1' })
    mockSecureFetchWithPinnedIP.mockResolvedValue(jsonResponse({ job_id: 'job-1', result: {} }))
  })

  it('parses on the chosen server with the bearer key and the self-hosted egress profile', async () => {
    const result = await executeReadAnyDocParse(
      {
        ...auth,
        filePath: 'https://files.example.com/doc.pdf',
        pages: [2, 9],
        tableOutputFormat: 'html',
      },
      context
    )

    expect(result).toEqual({ success: true, output: { job_id: 'job-1', result: {} } })
    const [url, , request] = mockSecureFetchWithPinnedIP.mock.calls[0]
    expect(url).toBe('https://docs.example.com/parse')
    expect(mockValidateUrlWithDNS).toHaveBeenCalledWith(
      'https://docs.example.com/parse',
      'serverUrl',
      'selfHostedService'
    )
    expect(request.profile).toBe('selfHostedService')
    expect(request.maxRedirects).toBe(0)
    expect(request.headers.Authorization).toBe('Bearer rad-key')
    expect(JSON.parse(request.body)).toEqual({
      input: 'https://files.example.com/doc.pdf',
      settings: { page_range: [2, 9] },
      formatting: { table_output_format: 'html' },
    })
  })

  it('sends the schema, prompt and citation setting to /extract', async () => {
    await executeReadAnyDocExtract(
      {
        ...auth,
        filePath: 'https://files.example.com/doc.pdf',
        schema: { type: 'object', properties: { total: { type: 'number' } } },
        systemPrompt: 'Be precise.',
        citations: true,
      },
      context
    )

    const [url, , request] = mockSecureFetchWithPinnedIP.mock.calls[0]
    expect(url).toBe('https://docs.example.com/extract')
    expect(JSON.parse(request.body)).toEqual({
      input: 'https://files.example.com/doc.pdf',
      instructions: {
        schema: { type: 'object', properties: { total: { type: 'number' } } },
        system_prompt: 'Be precise.',
      },
      settings: { citations: { enabled: true } },
    })
  })

  it('refuses a server URL that fails the egress check, before sending anything', async () => {
    mockValidateUrlWithDNS.mockResolvedValue({ isValid: false, error: 'private address' })

    await expect(
      executeReadAnyDocParse({ ...auth, filePath: 'https://files.example.com/doc.pdf' }, context)
    ).rejects.toBeInstanceOf(ReadAnyDocOperationError)
    expect(mockSecureFetchWithPinnedIP).not.toHaveBeenCalled()
  })

  it('passes the server error detail through with its status', async () => {
    mockSecureFetchWithPinnedIP.mockResolvedValue(
      jsonResponse({ detail: 'ANTHROPIC_API_KEY is not set' }, { status: 502 })
    )

    await expect(
      executeReadAnyDocParse({ ...auth, filePath: 'https://files.example.com/doc.pdf' }, context)
    ).rejects.toMatchObject({
      status: 502,
      body: { success: false, error: 'ReadAnyDoc API error (502): ANTHROPIC_API_KEY is not set' },
    })
  })

  it('requires a signed-in caller', async () => {
    await expect(
      executeReadAnyDocParse(
        { ...auth, filePath: 'https://files.example.com/doc.pdf' },
        { ...context, userId: undefined }
      )
    ).rejects.toMatchObject({ status: 401 })
  })
})
