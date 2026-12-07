import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class RealtimeService {
  private server?: Server;

  setServer(server: Server) {
    this.server = server;
  }

  emitOrderStatus(orderId: number, status: string) {
    this.server?.to('order:' + orderId).emit('orderStatusChanged', {
      orderId,
      status,
    });
  }

  emitRiderLocation(orderId: number, data: unknown) {
    this.server?.to('order:' + orderId).emit('riderLocation', data);
  }
}
