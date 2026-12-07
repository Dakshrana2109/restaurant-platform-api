import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { OnGatewayInit } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { RealtimeService } from './realtime.service';

@WebSocketGateway()
export class RealtimeGateway implements OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly realtime: RealtimeService) {}

  afterInit(server: Server) {
    this.realtime.setServer(server);
  }

  @SubscribeMessage('joinOrder')
  joinOrder(
    @MessageBody() body: { orderId: number },
    @ConnectedSocket() socket: Socket,
  ) {
    socket.join('order:' + body.orderId);

    return {
      joined: true,
      room: 'order:' + body.orderId,
    };
  }
}
