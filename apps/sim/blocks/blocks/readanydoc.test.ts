import { describe, expect, it } from 'vitest'
import { ReadAnyDocBlock } from '@/blocks/blocks/readanydoc'

const file = { name: 'report.pdf', key: 'workspace/report.pdf', url: '/api/files/serve/report.pdf' }

describe('ReadAnyDocBlock tool calls', () => {
  it('routes each operation to its tool', () => {
    expect(ReadAnyDocBlock.tools.config?.tool?.({ operation: 'readanydoc_extract' })).toBe(
      'readanydoc_extract'
    )
    expect(ReadAnyDocBlock.tools.config?.tool?.({ operation: 'readanydoc_parse' })).toBe(
      'readanydoc_parse'
    )
  })

  it('accepts the page array an Agent tool call sends', () => {
    const params = ReadAnyDocBlock.tools.config?.params?.({
      file,
      pages: [1, 3],
      operation: 'readanydoc_parse',
    })

    expect(params?.pages).toEqual([1, 3])
  })
})
