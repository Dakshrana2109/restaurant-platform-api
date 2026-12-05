import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, ReviewTarget } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateReviewDto } from './dto/review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  // CUS-12: rate an order or a dish, only after delivery, once each.
  async create(customerId: number, orderId: number, dto: CreateReviewDto) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
      include: { items: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== OrderStatus.DELIVERED) {
      throw new BadRequestException(
        'You can review an order only after it is delivered',
      );
    }
    let dishId: number | null = null;
    if (dto.targetType === ReviewTarget.DISH) {
      if (!dto.dishId) {
        throw new BadRequestException('dishId is required for a dish review');
      }
      if (!order.items.some((i) => i.dishId === dto.dishId)) {
        throw new BadRequestException('This dish is not part of the order');
      }
      dishId = dto.dishId;
    }
    const exists = await this.prisma.review.findFirst({
      where: { orderId, customerId, targetType: dto.targetType, dishId },
    });
    if (exists) throw new ConflictException('You already reviewed this');

    const review = await this.prisma.review.create({
      data: {
        orderId,
        customerId,
        targetType: dto.targetType,
        dishId,
        rating: dto.rating,
        text: dto.text,
      },
    });
    if (dto.targetType === ReviewTarget.ORDER) {
      await this.refreshOutletRating(order.outletId);
    }
    return review;
  }

  private async refreshOutletRating(outletId: number) {
    const agg = await this.prisma.review.aggregate({
      where: { targetType: ReviewTarget.ORDER, order: { outletId } },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await this.prisma.outlet.update({
      where: { id: outletId },
      data: {
        avgRating: Math.round((agg._avg.rating ?? 0) * 10) / 10,
        ratingCount: agg._count.rating,
      },
    });
  }

  // Public list of outlet reviews.
  listForOutlet(outletId: number) {
    return this.prisma.review.findMany({
      where: { targetType: ReviewTarget.ORDER, order: { outletId } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        rating: true,
        text: true,
        vendorReply: true,
        createdAt: true,
        customer: { select: { name: true } },
      },
    });
  }

  // VEN-10: vendor sees reviews of their outlets and can reply.
  listForVendor(userId: number) {
    return this.prisma.review.findMany({
      where: { order: { outlet: { vendor: { userId } } } },
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { name: true } },
        dish: { select: { name: true } },
      },
    });
  }

  async reply(userId: number, id: number, reply: string) {
    const review = await this.prisma.review.findFirst({
      where: { id, order: { outlet: { vendor: { userId } } } },
    });
    if (!review) throw new NotFoundException('Review not found');
    return this.prisma.review.update({
      where: { id },
      data: { vendorReply: reply },
    });
  }
}