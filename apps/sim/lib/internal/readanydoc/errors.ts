/** Error carrying the HTTP status and JSON body a ReadAnyDoc tool operation answers with. */
export class ReadAnyDocOperationError extends Error {
  constructor(
    readonly status: number,
    readonly body: { success: false; error: string }
  ) {
    super(body.error)
    this.name = 'ReadAnyDocOperationError'
  }
}
