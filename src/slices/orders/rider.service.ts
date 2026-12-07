import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { RealtimeService } from '../../realtime/realtime.service';

// The dummy rider needs this long to reach the customer.
const TRIP_MS = 60_000;
const rad = (d: number) => (d * Math.PI) / 180;

@Injectable()
export class RiderService {
  // When each trip started (kept in memory for the simulation).
  private readonly started = new Map<number, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  // Called when the vendor sends the order out for delivery.
  async dispatch(orderId: number) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { outlet: true },
    });
    if (!order) return;
    let rider = await this.prisma.rider.findFirst({
      where: { status: 'IDLE' },
      orderBy: { id: 'asc' },
    });
    if (!rider) {
      const count = await this.prisma.rider.count();
      rider = await this.prisma.rider.create({
        data: { name: 'Rider ' + (count + 1) },
      });
    }
    await this.prisma.rider.update({
      where: { id: rider.id },
      data: {
        status: 'BUSY',
        currentLat: order.outlet.lat,
        currentLng: order.outlet.lng,
      },
    });
    await this.prisma.order.update({
      where: { id: orderId },
      data: { riderId: rider.id },
    });
    this.started.set(orderId, Date.now());
  }

  // Called when the order is delivered.
  async release(orderId: number) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order || !order.riderId) return;
    await this.prisma.rider.update({
      where: { id: order.riderId },
      data: {
        status: 'IDLE',
        currentLat: order.deliveryLat,
        currentLng: order.deliveryLng,
      },
    });
    this.started.delete(orderId);
  }

  // CUS-09: where is the rider now?
  async track(customerId: number, orderId: number) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
      include: { outlet: true, rider: true },
    });
    if (!order) throw new NotFoundException('Order not found');

    if (
      order.status !== OrderStatus.OUT_FOR_DELIVERY &&
      order.status !== OrderStatus.DELIVERED
    ) {
      return {
        orderId,
        status: order.status,
        message: 'Tracking starts when the order is out for delivery',
      };
    }

    const oLat = order.outlet.lat;
    const oLng = order.outlet.lng;
    const dLat = order.deliveryLat;
    const dLng = order.deliveryLng;

    let progress = 1;
    if (order.status === OrderStatus.OUT_FOR_DELIVERY) {
      const start = this.started.get(orderId) ?? Date.now();
      this.started.set(orderId, start);
      progress = Math.min(1, (Date.now() - start) / TRIP_MS);
    }
    const lat = oLat + (dLat - oLat) * progress;
    const lng = oLng + (dLng - oLng) * progress;

    const y = Math.sin(rad(dLng - oLng)) * Math.cos(rad(dLat));
    const x =
      Math.cos(rad(oLat)) * Math.sin(rad(dLat)) -
      Math.sin(rad(oLat)) * Math.cos(rad(dLat)) * Math.cos(rad(dLng - oLng));
    const heading = (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;

    if (order.riderId) {
      await this.prisma.rider.update({
        where: { id: order.riderId },
        data: { currentLat: lat, currentLng: lng },
      });
    }
    const tracking = {
      orderId,
      status: order.status,
      rider: order.rider ? { id: order.rider.id, name: order.rider.name } : null,
      position: { lat, lng, heading: Math.round(heading) },
      progress: Math.round(progress * 100) / 100,
      etaSeconds: Math.round(((1 - progress) * TRIP_MS) / 1000),
    };

    this.realtime.emitRiderLocation(orderId, tracking);

    return tracking;
  }
}

