import { Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { distanceKm, isWithinHours } from '../../shared/utils/geo';
import { BrowseOutletsDto } from './dto/browse.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  // CUS-02 / CUS-03 / BR-01: only outlets whose delivery range covers the customer.
  async browse(q: BrowseOutletsDto) {
    const where: Prisma.OutletWhereInput = {
      isActive: true,
      isOpen: true,
      approvalStatus: ApprovalStatus.APPROVED,
    };
    if (q.cuisine) {
      where.cuisine = {
        contains: q.cuisine,
        mode: Prisma.QueryMode.insensitive,
      };
    }
    if (q.minRating !== undefined) where.avgRating = { gte: q.minRating };

    const outlets = await this.prisma.outlet.findMany({ where });
    const now = new Date();
    const offers = await this.prisma.offer.findMany({
      where: {
        approvalStatus: ApprovalStatus.APPROVED,
        isActive: true,
        validFrom: { lte: now },
        validTo: { gte: now },
      },
      select: { outletId: true },
    });
    const platformOffer = offers.some((o) => o.outletId === null);
    const outletOffers = new Set(offers.map((o) => o.outletId));

    let result = outlets
      .map((o) => ({ o, d: distanceKm(q.lat, q.lng, o.lat, o.lng) }))
      .filter((x) => x.d <= x.o.deliveryRadiusKm)
      .map(({ o, d }) => ({
        id: o.id,
        name: o.name,
        address: o.address,
        cuisine: o.cuisine,
        lat: o.lat,
        lng: o.lng,
        deliveryRadiusKm: o.deliveryRadiusKm,
        openTime: o.openTime,
        closeTime: o.closeTime,
        photos: o.photos,
        avgRating: o.avgRating,
        ratingCount: o.ratingCount,
        distanceKm: Math.round(d * 100) / 100,
        openNow: isWithinHours(o.openTime, o.closeTime, now),
        hasOffer: platformOffer || outletOffers.has(o.id),
      }));

    if (q.maxDistanceKm !== undefined) {
      result = result.filter((o) => o.distanceKm <= (q.maxDistanceKm as number));
    }
    if (q.openNow === 'true') result = result.filter((o) => o.openNow);
    if (q.hasOffers === 'true') result = result.filter((o) => o.hasOffer);
    return result.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  // CUS-04: menu by category, only dishes that are available.
  async menu(outletId: number) {
    const outlet = await this.prisma.outlet.findFirst({
      where: {
        id: outletId,
        isActive: true,
        approvalStatus: ApprovalStatus.APPROVED,
      },
      select: {
        id: true,
        name: true,
        address: true,
        cuisine: true,
        openTime: true,
        closeTime: true,
        isOpen: true,
      },
    });
    if (!outlet) throw new NotFoundException('Outlet not found');
    const categories = await this.prisma.menuCategory.findMany({
      where: { outletId },
      orderBy: { sortOrder: 'asc' },
      include: {
        dishes: { where: { isAvailable: true }, orderBy: { id: 'asc' } },
      },
    });
    return { outlet, categories };
  }
}