export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function notFound(message = 'O recurso solicitado não foi encontrado.') {
  return new AppError(404, 'NOT_FOUND', message)
}

export function validationError(message: string) {
  return new AppError(422, 'VALIDATION_ERROR', message)
}
