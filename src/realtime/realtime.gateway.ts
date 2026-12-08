import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { SkipThrottle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { Public } from '../shared/decorators/public.decorator';
import { PrismaService } from '../shared/prisma/prisma.service';
import type { JwtPayload } from '../shared/types/jwt-payload';
import { RealtimeService } from './realtime.service';

// The global HTTP guards do not suit sockets, so this gateway checks the
// access token itself when a client connects, and checks order ownership
// before letting anyone join an order room.
@Public()
@SkipThrottle()
@WebSocketGateway({
  cors: { origin: ['http://localhost:3000'], credentials: true },
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly realtime: RealtimeService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(server: Server) {
    this.realtime.setServer(server);
    // Refuse any connection without a valid access token.
    server.use((socket, next) => {
      void this.authenticate(socket).then(
        () => next(),
        () => next(new Error('Unauthorized')),
      );
    });
  }

  private async authenticate(socket: Socket): Promise<void> {
    const auth = socket.handshake.auth as Record<string, unknown> | undefined;
    const header = socket.handshake.headers.authorization;
    const token =
      typeof auth?.token === 'string'
        ? auth.token
        : typeof header === 'string'
          ? header.replace(/^Bearer\s+/i, '')
          : '';
    const user = await this.jwt.verifyAsync<JwtPayload>(token, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
    socket.data.user = user;
  }

  // Vendors get new-order alerts, customers get their own updates.
  handleConnection(socket: Socket) {
    const user = socket.data.user as JwtPayload | undefined;
    if (!user) return;
    if (user.role === Role.VENDOR) void socket.join('vendor:' + user.sub);
    if (user.role === Role.CUSTOMER) void socket.join('customer:' + user.sub);
    if (user.role === Role.ADMIN) void socket.join('admins');
  }

  @SubscribeMessage('joinOrder')
  async joinOrder(
    @MessageBody() body: { orderId?: unknown },
    @ConnectedSocket() socket: Socket,
  ) {
    const user = socket.data.user as JwtPayload | undefined;
    if (!user) return { joined: false, error: 'Not authenticated' };
    const orderId = Number(body?.orderId);
    if (!Number.isInteger(orderId) || orderId < 1) {
      return { joined: false, error: 'Invalid order' };
    }
    let allowed = user.role === Role.ADMIN;
    if (!allowed) {
      const order = await this.prisma.order.findFirst({
        where: {
          id: orderId,
          OR: [
            { customerId: user.sub },
            { outlet: { vendor: { userId: user.sub } } },
          ],
        },
        select: { id: true },
      });
      allowed = order !== null;
    }
    if (!allowed) return { joined: false, error: 'Not your order' };
    await socket.join('order:' + orderId);
    return { joined: true, room: 'order:' + orderId };
  }

  @SubscribeMessage('leaveOrder')
  async leaveOrder(
    @MessageBody() body: { orderId?: unknown },
    @ConnectedSocket() socket: Socket,
  ) {
    await socket.leave('order:' + Number(body?.orderId));
    return { left: true };
  }
}