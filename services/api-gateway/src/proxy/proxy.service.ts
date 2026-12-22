import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import type { Socket } from 'node:net';
import {
  SERVICE_URL_DEFAULTS,
  identityHeaders,
  internalToken,
  INTERNAL_TOKEN_HEADER,
  serviceUrl,
  type ServiceUrlKey,
} from '@hypoxy/nest-common';
import { TokenVerifier, bearerToken } from '../auth/token-verifier';
import { TRUSTED_HEADERS, isForbiddenPath, isPublicPath, resolveRoute } from './routes';

function sendJson(res: Response, status: number, message: string): void {
  res.status(status).json({ statusCode: status, message });
}

/**
 * The single public entry point. For each `/api` request it removes every identity header
 * the client sent, verifies the token, sets the trusted identity and streams the request to
 * the owning service. One proxy per service is created once, at start-up.
 */
@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);
  private readonly proxies = new Map<ServiceUrlKey, RequestHandler>();

  constructor(
    private readonly config: ConfigService,
    private readonly tokens: TokenVerifier,
  ) {
    for (const key of Object.keys(SERVICE_URL_DEFAULTS) as ServiceUrlKey[]) {
      this.proxies.set(key, this.createProxy(serviceUrl(this.config, key)));
    }
  }

  /** Express middleware. An arrow function, so it keeps `this` when Express calls it. */
  readonly handle = (req: Request, res: Response, next: NextFunction): void => {
    const path = req.path;
    if (!path.startsWith('/api/')) {
      next();
      return;
    }
    const service = resolveRoute(path);
    if (!service || isForbiddenPath(path)) {
      sendJson(res, 404, 'Not found');
      return;
    }

    const token = bearerToken(req.headers.authorization);
    for (const header of TRUSTED_HEADERS) Reflect.deleteProperty(req.headers, header);

    if (isPublicPath(path, req.method)) {
      req.headers[INTERNAL_TOKEN_HEADER] = internalToken();
    } else {
      const verified = this.tokens.verify(token);
      if (!verified) {
        sendJson(res, 401, 'Sign in again: the access token is missing or has expired');
        return;
      }
      Object.assign(req.headers, identityHeaders(verified.user));
    }

    const proxy = this.proxies.get(service);
    if (!proxy) {
      sendJson(res, 404, 'Not found');
      return;
    }
    void proxy(req, res, next);
  };

  /** Protected, so tests can swap the network proxy for a stub. */
  protected createProxy(target: string): RequestHandler {
    return createProxyMiddleware<Request, Response>({
      target,
      changeOrigin: true,
      proxyTimeout: 30_000,
      pathRewrite: { '^/api': '' },
      on: {
        error: (error: Error, req: Request, res: Response | Socket) => {
          this.logger.error({ err: error, path: req.path, target }, 'Proxy error');
          if ('status' in res && !res.headersSent)
            sendJson(res, 502, 'The service is unavailable. Try again shortly.');
        },
      },
    });
  }
}
