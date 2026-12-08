import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { OrderStatus, Prisma } from '@prisma/client';
import { RealtimeService } from '../../realtime/realtime.service';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { distanceKm } from '../../shared/utils/geo';
import { SettingsService } from '../settings/settings.service';

interface Point {
  lat: number;
  lng: number;
}

interface Leg {
  a: Point;
  b: Point;
  km: number;
}

interface Trip {
  orderId: number;
  start: number;
  durationMs: number;
  speedKmh: number;
  from: Point;
  to: Point;
  route: Point[];
  legs: Leg[];
  totalKm: number;
}

type OrderWithOutlet = Prisma.OrderGetPayload<{ include: { outlet: true } }>;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const SEGMENTS = 10;
// Very short trips still take this long, so the demo is visible.
const MIN_TRIP_MS = 15_000;

function bearing(a: Point, b: Point): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

// RS-01: a gently curved route from the outlet to the customer.
function buildRoute(from: Point, to: Point, orderId: number) {
  const curve = 0.15 * (orderId % 2 === 0 ? 1 : -1);
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  const route: Point[] = [from];
  const legs: Leg[] = [];
  let prev: Point = from;
  let totalKm = 0;
  for (let i = 1; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    const bulge = i === SEGMENTS ? 0 : Math.sin(Math.PI * t) * curve;
    const p: Point = {
      lat: from.lat + dLat * t - dLng * bulge,
      lng: from.lng + dLng * t + dLat * bulge,
    };
    const km = distanceKm(prev.lat, prev.lng, p.lat, p.lng);
    legs.push({ a: prev, b: p, km });
    route.push(p);
    totalKm += km;
    prev = p;
  }
  return { route, legs, totalKm };
}

function positionAt(trip: Trip, progress: number) {
  let remaining = Math.min(Math.max(progress, 0), 1) * trip.totalKm;
  let last: Leg | undefined;
  for (const leg of trip.legs) {
    last = leg;
    if (remaining <= leg.km) {
      const f = leg.km === 0 ? 1 : remaining / leg.km;
      return {
        lat: leg.a.lat + (leg.b.lat - leg.a.lat) * f,
        lng: leg.a.lng + (leg.b.lng - leg.a.lng) * f,
        heading: Math.round(bearing(leg.a, leg.b)),
      };
    }
    remaining -= leg.km;
  }
  return {
    lat: trip.to.lat,
    lng: trip.to.lng,
    heading: last ? Math.round(bearing(last.a, last.b)) : 0,
  };
}

@Injectable()
export class RiderService implements OnModuleInit {
  private readonly logger = new Logger(RiderService.name);
  // Trips on the road right now (RS-02).
  private readonly trips = new Map<number, Trip>();
  private ticking = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly settings: SettingsService,
  ) {}

  // After an API restart, riders still on the road carry on.
  async onModuleInit() {
    try {
      const orders = await this.prisma.order.findMany({
        where: { status: OrderStatus.OUT_FOR_DELIVERY },
        include: { outlet: true },
      });
      for (const o of orders) {
        this.trips.set(o.id, await this.makeTrip(o, o.updatedAt.getTime()));
      }
    } catch (e) {
      this.logger.warn('Could not resume trips: ' + String(e));
    }
  }

  // RS-04: the trip time comes from the route length and the speed setting.
  private async makeTrip(order: OrderWithOutlet, start: number): Promise<Trip> {
    const speedKmh = (await this.settings.all()).riderSpeedKmh;
    const from: Point = { lat: order.outlet.lat, lng: order.outlet.lng };
    const to: Point = { lat: order.deliveryLat, lng: order.deliveryLng };
    const built = buildRoute(from, to, order.id);
    const durationMs = Math.max(
      MIN_TRIP_MS,
      (built.totalKm / speedKmh) * 3_600_000,
    );
    return { orderId: order.id, start, durationMs, speedKmh, from, to, ...built };
  }

  private snapshot(trip: Trip, now: number) {
    const progress = Math.min(
      1,
      Math.max(0, (now - trip.start) / trip.durationMs),
    );
    const pos = positionAt(trip, progress);
    return {
      progress: Math.round(progress * 1000) / 1000,
      lat: pos.lat,
      lng: pos.lng,
      heading: pos.heading,
      etaSeconds: Math.ceil(((1 - progress) * trip.durationMs) / 1000),
    };
  }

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
    this.trips.set(orderId, await this.makeTrip(order, Date.now()));
  }

  // Called when the order is delivered, by the vendor or by the simulation.
  async release(orderId: number) {
    this.trips.delete(orderId);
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
  }

  // RS-03: once a second, push every rider position to the customer.
  @Interval(1000)
  async tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const now = Date.now();
      for (const trip of Array.from(this.trips.values())) {
        const s = this.snapshot(trip, now);
        this.realtime.emitRiderLocation(trip.orderId, {
          orderId: trip.orderId,
          lat: s.lat,
          lng: s.lng,
          heading: s.heading,
          eta: s.etaSeconds,
          etaSeconds: s.etaSeconds,
          progress: s.progress,
          timestamp: new Date().toISOString(),
        });
        if (s.progress >= 1) await this.complete(trip.orderId);
      }
    } catch (e) {
      this.logger.warn('Rider tick failed: ' + String(e));
    } finally {
      this.ticking = false;
    }
  }

  // Section 6: when the simulation ends, the system marks the order delivered.
  private async complete(orderId: number) {
    const res = await this.prisma.order.updateMany({
      where: { id: orderId, status: OrderStatus.OUT_FOR_DELIVERY },
      data: { status: OrderStatus.DELIVERED },
    });
    await this.release(orderId);
    if (res.count > 0) {
      this.realtime.emitOrderStatus(orderId, OrderStatus.DELIVERED);
    }
  }

  // CUS-09: where is the rider now? (The same data is also pushed by socket.)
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

    const delivered = order.status === OrderStatus.DELIVERED;
    let trip = this.trips.get(orderId);
    if (!trip) {
      trip = await this.makeTrip(order, delivered ? 0 : order.updatedAt.getTime());
    }
    const s = delivered
      ? { progress: 1, ...positionAt(trip, 1), etaSeconds: 0 }
      : this.snapshot(trip, Date.now());
    return {
      orderId,
      status: order.status,
      rider: order.rider ? { id: order.rider.id, name: order.rider.name } : null,
      position: { lat: s.lat, lng: s.lng, heading: s.heading },
      progress: s.progress,
      etaSeconds: s.etaSeconds,
      origin: trip.from,
      destination: trip.to,
      route: trip.route,
      totalKm: Math.round(trip.totalKm * 100) / 100,
      speedKmh: trip.speedKmh,
    };
  }
}