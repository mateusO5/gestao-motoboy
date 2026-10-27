type ApiErrorBody = {
  error: {
    code: string
    message: string
    requestId?: string
  }
}

export type ApiRequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
  sessionToken?: string
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false
  }

  const error = value.error
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string' &&
    (!('requestId' in error) || typeof error.requestId === 'string')
  )
}

export class ApiError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly requestId?: string

  constructor(
    message: string,
    statusCode: number,
    code: string,
    requestId?: string,
  ) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
    this.requestId = requestId
  }
}

export async function apiRequest(path: string, options: ApiRequestOptions = {}): Promise<unknown> {
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim()

  if (!baseUrl) {
    throw new Error('A variável VITE_API_BASE_URL não foi configurada.')
  }

  const { body, sessionToken, ...requestOptions } = options
  const headers = new Headers(requestOptions.headers)
  headers.set('Accept', 'application/json')

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`)
  }

  const response = await fetch(new URL(path.replace(/^\/+/, ''), `${baseUrl.replace(/\/+$/, '')}/`), {
    ...requestOptions,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers,
  })

  if (response.status === 204) {
    return undefined
  }

  const responseBody: unknown = await response.json().catch(() => undefined)

  if (!response.ok) {
    if (!isApiErrorBody(responseBody)) {
      throw new ApiError('A API retornou uma resposta de erro inválida.', response.status, 'INVALID_ERROR_RESPONSE')
    }

    throw new ApiError(
      responseBody.error.message,
      response.status,
      responseBody.error.code,
      responseBody.error.requestId,
    )
  }

  if (responseBody === undefined) {
    throw new ApiError('A API retornou uma resposta inválida.', response.status, 'INVALID_RESPONSE')
  }

  return responseBody
}

export function getErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    return error.message
  }

  // fetch rejeita com TypeError quando não há conexão com a API.
  if (error instanceof TypeError) {
    return 'Não foi possível conectar à API. Verifique a conexão e tente novamente.'
  }

  return error instanceof Error ? error.message : 'Ocorreu um erro inesperado.'
}
