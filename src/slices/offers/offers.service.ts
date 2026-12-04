import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalStatus, OfferScope } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateOfferDto, VendorCreateOfferDto } from './dto/offer.dto';

@Injectable()
export class OffersService {
  constructor(private readonly prisma: PrismaService) {}

  private async checkDatesAndCode(dto: CreateOfferDto) {
    if (new Date(dto.validTo) <= new Date(dto.validFrom)) {
      throw new BadRequestException('validTo must be after validFrom');
    }
    if (dto.code) {
      const taken = await this.prisma.offer.findUnique({
        where: { code: dto.code.toUpperCase() },
      });
      if (taken) throw new ConflictException('This offer code already exists');
    }
  }

  private data(dto: CreateOfferDto) {
    return {
      title: dto.title,
      code: dto.code ? dto.code.toUpperCase() : null,
      type: dto.type,
      value: dto.value,
      minOrder: dto.minOrder ?? 0,
      validFrom: new Date(dto.validFrom),
      validTo: new Date(dto.validTo),
    };
  }

  async vendorCreate(userId: number, dto: VendorCreateOfferDto) {
    const outlet = await this.prisma.outlet.findFirst({
      where: { id: dto.outletId, vendor: { userId } },
    });
    if (!outlet) throw new NotFoundException('Outlet not found');
    await this.checkDatesAndCode(dto);
    return this.prisma.offer.create({
      data: {
        ...this.data(dto),
        scope: OfferScope.OUTLET,
        outletId: outlet.id,
        createdById: userId,
        approvalStatus: ApprovalStatus.PENDING,
      },
    });
  }

  vendorList(userId: number) {
    return this.prisma.offer.findMany({
      where: { outlet: { vendor: { userId } } },
      orderBy: { id: 'desc' },
    });
  }

  async adminCreate(userId: number, dto: CreateOfferDto) {
    await this.checkDatesAndCode(dto);
    return this.prisma.offer.create({
      data: {
        ...this.data(dto),
        scope: OfferScope.PLATFORM,
        createdById: userId,
        approvalStatus: ApprovalStatus.APPROVED,
      },
    });
  }

  adminList(status?: ApprovalStatus) {
    return this.prisma.offer.findMany({
      where: status ? { approvalStatus: status } : {},
      orderBy: { id: 'asc' },
    });
  }

  private async mustExist(id: number) {
    const offer = await this.prisma.offer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Offer not found');
  }

  async setApproval(id: number, status: ApprovalStatus) {
    await this.mustExist(id);
    return this.prisma.offer.update({
      where: { id },
      data: { approvalStatus: status },
    });
  }

  async retire(id: number) {
    await this.mustExist(id);
    return this.prisma.offer.update({
      where: { id },
      data: { isActive: false },
    });
  }
}