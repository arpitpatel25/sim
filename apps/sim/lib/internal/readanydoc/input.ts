import { z } from 'zod'
import { resolvedSecretTraceProvenanceSchema } from '@/lib/api/contracts/primitives'
import { RESOLVED_SECRET_PROVENANCE_FIELD } from '@/lib/execution/private-tool-metadata'
import { RawFileInputSchema } from '@/lib/uploads/utils/file-schemas'

const baseFields = {
  accessToken: z.string().min(1, 'API key is required'),
  domain: z.string().min(1, 'Server URL is required'),
  filePath: z.string().optional(),
  file: RawFileInputSchema.optional(),
  pages: z.array(z.number().int().positive()).max(10_000).optional(),
  [RESOLVED_SECRET_PROVENANCE_FIELD]: resolvedSecretTraceProvenanceSchema.optional(),
}

export const readAnyDocParseInputSchema = z.object({
  ...baseFields,
  tableOutputFormat: z.enum(['html', 'md']).optional(),
})

export const readAnyDocExtractInputSchema = z.object({
  ...baseFields,
  schema: z.record(z.string(), z.unknown()),
  systemPrompt: z.string().max(20_000).optional(),
  citations: z.boolean().optional(),
})

export type ReadAnyDocParseInput = z.infer<typeof readAnyDocParseInputSchema>
export type ReadAnyDocExtractInput = z.infer<typeof readAnyDocExtractInputSchema>
