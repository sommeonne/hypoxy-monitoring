import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { identityHeaders, type AuthUser } from '../auth/auth-user';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ServiceRequest {
  method?: Method;
  body?: unknown;
  /** Defaults to 5 seconds. */
  timeoutMs?: number;
}

/** Maps a status code from another service to the exception this service should throw. */
export function upstreamException(status: number, message: string): HttpException {
  switch (status) {
    case 400:
      return new BadRequestException(message);
    case 401:
      return new UnauthorizedException(message);
    case 403:
      return new ForbiddenException(message);
    case 404:
      return new NotFoundException(message);
    case 409:
      return new ConflictException(message);
    case 422:
      return new UnprocessableEntityException(message);
    case 503:
      return new ServiceUnavailableException(message);
    default:
      return new BadGatewayException(message);
  }
}

async function readMessage(response: Response): Promise<string> {
  const text = await response.text().catch(() => '');
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && 'message' in parsed) {
      const { message } = parsed;
      if (typeof message === 'string') return message;
      if (Array.isArray(message)) return message.join(', ');
    }
  } catch {
    // The body is not JSON: use it as is.
  }
  return text || response.statusText;
}

/**
 * Typed HTTP client for calls between services. It forwards the caller identity and turns
 * an error status from the other service into the matching Nest exception.
 */
@Injectable()
export class ServiceClient {
  private readonly logger = new Logger(ServiceClient.name);

  async request<T>(
    baseUrl: string,
    path: string,
    user: AuthUser,
    options: ServiceRequest = {},
  ): Promise<T> {
    const { method = 'GET', body, timeoutMs = 5000 } = options;
    const url = `${baseUrl}${path}`;
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          ...identityHeaders(user),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      this.logger.error(
        `${method} ${url} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new BadGatewayException('A dependent service is unavailable');
    }

    if (!response.ok) {
      throw upstreamException(response.status, await readMessage(response));
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  get<T>(baseUrl: string, path: string, user: AuthUser): Promise<T> {
    return this.request<T>(baseUrl, path, user);
  }

  post<T>(
    baseUrl: string,
    path: string,
    user: AuthUser,
    body: unknown,
    timeoutMs?: number,
  ): Promise<T> {
    return this.request<T>(baseUrl, path, user, { method: 'POST', body, timeoutMs });
  }

  put<T>(baseUrl: string, path: string, user: AuthUser, body: unknown): Promise<T> {
    return this.request<T>(baseUrl, path, user, { method: 'PUT', body });
  }

  async delete(baseUrl: string, path: string, user: AuthUser): Promise<void> {
    await this.request<undefined>(baseUrl, path, user, { method: 'DELETE' });
  }
}
