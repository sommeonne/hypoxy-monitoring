import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import {
  Role,
  socketRooms,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type SessionDto,
  type SessionJoinResult,
} from '@hypoxy/contracts';
import { ServiceClient, serviceUrl, type AuthUser } from '@hypoxy/nest-common';
import { TokenVerifier } from '../auth/token-verifier';

export interface SocketData {
  user: AuthUser;
  expiryTimer?: NodeJS.Timeout;
}

type InterServerEvents = Record<string, never>;
export type HypoxyServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;
export type HypoxySocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  Partial<SocketData>
>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Live events for doctors and patients. A doctor joins their doctor room, a patient their
 * patient room. A session room is joined on request, after session-service confirms access.
 */
@WebSocketGateway({
  cors: { origin: process.env.FRONTEND_URL ?? 'http://localhost:5173', credentials: true },
})
export class EventsGateway
  implements OnGatewayConnection<HypoxySocket>, OnGatewayDisconnect<HypoxySocket>
{
  @WebSocketServer()
  server!: HypoxyServer;

  private readonly logger = new Logger(EventsGateway.name);

  constructor(
    private readonly tokens: TokenVerifier,
    private readonly client: ServiceClient,
    private readonly config: ConfigService,
  ) {}

  async handleConnection(socket: HypoxySocket): Promise<void> {
    const auth = socket.handshake.auth as { token?: unknown };
    const verified = this.tokens.verify(typeof auth.token === 'string' ? auth.token : null);
    if (!verified || verified.user.role === Role.Admin) {
      socket.disconnect(true);
      return;
    }
    const { user, expiresAt } = verified;
    socket.data.user = user;
    if (user.role === Role.Doctor) await socket.join(socketRooms.doctor(user.id));
    if (user.patientId) await socket.join(socketRooms.patient(user.patientId));
    if (expiresAt) {
      // An expired token must not keep a live connection open.
      const delay = Math.max(0, expiresAt * 1000 - Date.now());
      socket.data.expiryTimer = setTimeout(() => socket.disconnect(true), delay);
    }
  }

  handleDisconnect(socket: HypoxySocket): void {
    if (socket.data.expiryTimer) clearTimeout(socket.data.expiryTimer);
  }

  @SubscribeMessage('session:join')
  async join(
    @MessageBody() sessionId: unknown,
    @ConnectedSocket() socket: HypoxySocket,
  ): Promise<SessionJoinResult> {
    const user = socket.data.user;
    if (!user) return { ok: false, error: 'Not signed in' };
    if (typeof sessionId !== 'string' || !UUID.test(sessionId))
      return { ok: false, error: 'Invalid session id' };
    try {
      await this.client.get<SessionDto>(
        serviceUrl(this.config, 'SESSION_SERVICE_URL'),
        `/sessions/${sessionId}`,
        user,
      );
    } catch (error) {
      this.logger.debug({ err: error, sessionId }, 'Session join refused');
      return { ok: false, error: 'Session not found' };
    }
    await socket.join(socketRooms.session(sessionId));
    return { ok: true };
  }

  @SubscribeMessage('session:leave')
  async leave(
    @MessageBody() sessionId: unknown,
    @ConnectedSocket() socket: HypoxySocket,
  ): Promise<void> {
    if (typeof sessionId === 'string') await socket.leave(socketRooms.session(sessionId));
  }
}
