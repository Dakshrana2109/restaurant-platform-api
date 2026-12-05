import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateCardDto, UpdateCardDto } from './dto/card.dto';

const withCategories = {
  categories: { select: { id: true, name: true } },
};

@Injectable()
export class MenuCardsService {
  constructor(private readonly prisma: PrismaService) {}

  // The outlet must belong to the logged-in vendor.
  private async ownOutlet(userId: number, outletId: number) {
    const outlet = await this.prisma.outlet.findFirst({
      where: { id: outletId, vendor: { userId } },
    });
    if (!outlet) throw new NotFoundException('Outlet not found');
  }

  // Every chosen category must belong to the same outlet.
  private async checkCategories(outletId: number, ids: number[]) {
    const unique = Array.from(new Set(ids));
    const found = await this.prisma.menuCategory.count({
      where: { id: { in: unique }, outletId },
    });
    if (found !== unique.length) {
      throw new BadRequestException(
        'One or more categories do not belong to this outlet',
      );
    }
    return unique.map((id) => ({ id }));
  }

  private checkDates(from?: string, to?: string) {
    if (from && to && new Date(to) <= new Date(from)) {
      throw new BadRequestException('activeTo must be after activeFrom');
    }
  }

  async create(userId: number, outletId: number, dto: CreateCardDto) {
    await this.ownOutlet(userId, outletId);
    this.checkDates(dto.activeFrom, dto.activeTo);
    const connect = dto.categoryIds
      ? await this.checkCategories(outletId, dto.categoryIds)
      : [];
    return this.prisma.menuCard.create({
      data: {
        outletId,
        name: dto.name,
        activeFrom: dto.activeFrom ? new Date(dto.activeFrom) : undefined,
        activeTo: dto.activeTo ? new Date(dto.activeTo) : undefined,
        categories: { connect },
      },
      include: withCategories,
    });
  }

  async list(userId: number, outletId: number) {
    await this.ownOutlet(userId, outletId);
    return this.prisma.menuCard.findMany({
      where: { outletId },
      orderBy: { id: 'asc' },
      include: withCategories,
    });
  }

  async update(
    userId: number,
    outletId: number,
    id: number,
    dto: UpdateCardDto,
  ) {
    await this.ownOutlet(userId, outletId);
    const card = await this.prisma.menuCard.findFirst({
      where: { id, outletId },
    });
    if (!card) throw new NotFoundException('Menu card not found');
    this.checkDates(dto.activeFrom, dto.activeTo);
    const set = dto.categoryIds
      ? await this.checkCategories(outletId, dto.categoryIds)
      : undefined;
    return this.prisma.menuCard.update({
      where: { id },
      data: {
        name: dto.name,
        activeFrom: dto.activeFrom ? new Date(dto.activeFrom) : undefined,
        activeTo: dto.activeTo ? new Date(dto.activeTo) : undefined,
        categories: set ? { set } : undefined,
      },
      include: withCategories,
    });
  }

  async remove(userId: number, outletId: number, id: number) {
    await this.ownOutlet(userId, outletId);
    const card = await this.prisma.menuCard.findFirst({
      where: { id, outletId },
    });
    if (!card) throw new NotFoundException('Menu card not found');
    await this.prisma.menuCard.delete({ where: { id } });
    return { message: 'Menu card deleted' };
  }
}