import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  OfferScope,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateOfferDto } from './dto/create-offer.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';

@Injectable()
export class OffersService {
  constructor(private readonly prisma: PrismaService) {}

  private validateDates(validFrom: Date, validTo: Date) {
    if (validTo <= validFrom) {
      throw new BadRequestException('validTo must be after validFrom');
    }
  }

  private async approvedVendorOutlet(userId: number, outletId: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor || vendor.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException('Your vendor account is not approved yet');
    }
    const outlet = await this.prisma.outlet.findFirst({
      where: { id: outletId, vendorId: vendor.id },
    });
    if (!outlet) {
      throw new NotFoundException('Outlet not found');
    }
    return { vendor, outlet };
  }

  async vendorCreate(userId: number, dto: CreateOfferDto) {
    if (!dto.outletId) {
      throw new BadRequestException('outletId is required for vendor offers');
    }
    const { outlet } = await this.approvedVendorOutlet(userId, dto.outletId);
    const validFrom = new Date(dto.validFrom);
    const validTo = new Date(dto.validTo);
    this.validateDates(validFrom, validTo);

    const data: Prisma.OfferUncheckedCreateInput = {
      scope: OfferScope.OUTLET,
      outletId: outlet.id,
      title: dto.title,
      type: dto.type,
      value: new Prisma.Decimal(dto.value.toFixed(2)),
      minOrder: new Prisma.Decimal((dto.minOrder ?? 0).toFixed(2)),
      validFrom,
      validTo,
      approvalStatus: ApprovalStatus.PENDING,
      isActive: dto.isActive ?? true,
      createdById: userId,
    };
    if (dto.code !== undefined) data.code = dto.code.trim().toUpperCase();

    return this.prisma.offer.create({ data });
  }

  createForVendor(userId: number, dto: CreateOfferDto) {
    return this.vendorCreate(userId, dto);
  }

  async vendorList(userId: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor) return [];
    return this.prisma.offer.findMany({
      where: { outlet: { vendorId: vendor.id } },
      orderBy: { id: 'desc' },
      include: { outlet: { select: { id: true, name: true } } },
    });
  }

  listMine(userId: number) {
    return this.vendorList(userId);
  }

  async updateMine(userId: number, offerId: number, dto: UpdateOfferDto) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor || vendor.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException('Your vendor account is not approved yet');
    }
    const offer = await this.prisma.offer.findFirst({
      where: { id: offerId, outlet: { vendorId: vendor.id } },
    });
    if (!offer) throw new NotFoundException('Offer not found');

    const validFrom = dto.validFrom ? new Date(dto.validFrom) : offer.validFrom;
    const validTo = dto.validTo ? new Date(dto.validTo) : offer.validTo;
    this.validateDates(validFrom, validTo);

    const data: Prisma.OfferUncheckedUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.code !== undefined) data.code = dto.code.trim().toUpperCase();
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.value !== undefined) data.value = new Prisma.Decimal(dto.value.toFixed(2));
    if (dto.minOrder !== undefined) data.minOrder = new Prisma.Decimal(dto.minOrder.toFixed(2));
    if (dto.validFrom !== undefined) data.validFrom = validFrom;
    if (dto.validTo !== undefined) data.validTo = validTo;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    return this.prisma.offer.update({ where: { id: offerId }, data });
  }

  async removeMine(userId: number, offerId: number) {
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendor || vendor.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException('Your vendor account is not approved yet');
    }
    const offer = await this.prisma.offer.findFirst({
      where: { id: offerId, outlet: { vendorId: vendor.id } },
    });
    if (!offer) throw new NotFoundException('Offer not found');
    await this.prisma.offer.delete({ where: { id: offerId } });
    return { message: 'Offer deleted' };
  }

  async adminCreate(userId: number, dto: CreateOfferDto) {
    const scope = dto.scope ?? OfferScope.PLATFORM;
    if (scope === OfferScope.OUTLET && !dto.outletId) {
      throw new BadRequestException('outletId is required when scope is OUTLET');
    }
    if (dto.outletId) {
      const outlet = await this.prisma.outlet.findUnique({
        where: { id: dto.outletId },
      });
      if (!outlet) throw new NotFoundException('Outlet not found');
    }

    const validFrom = new Date(dto.validFrom);
    const validTo = new Date(dto.validTo);
    this.validateDates(validFrom, validTo);

    const data: Prisma.OfferUncheckedCreateInput = {
      scope,
      outletId: scope === OfferScope.OUTLET ? dto.outletId : null,
      title: dto.title,
      type: dto.type,
      value: new Prisma.Decimal(dto.value.toFixed(2)),
      minOrder: new Prisma.Decimal((dto.minOrder ?? 0).toFixed(2)),
      validFrom,
      validTo,
      approvalStatus: ApprovalStatus.APPROVED,
      isActive: dto.isActive ?? true,
      createdById: userId,
    };
    if (dto.code !== undefined) data.code = dto.code.trim().toUpperCase();

    return this.prisma.offer.create({ data });
  }

  createForAdmin(userId: number, dto: CreateOfferDto) {
    return this.adminCreate(userId, dto);
  }

  adminList(status?: ApprovalStatus) {
    return this.prisma.offer.findMany({
      where: status ? { approvalStatus: status } : {},
      orderBy: { id: 'desc' },
      include: {
        outlet: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true, role: true } },
      },
    });
  }

  listAll(status?: ApprovalStatus) {
    return this.adminList(status);
  }

  async setApproval(id: number, approvalStatus: ApprovalStatus) {
    const offer = await this.prisma.offer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Offer not found');
    const isActive = approvalStatus === ApprovalStatus.APPROVED;
    return this.prisma.offer.update({
      where: { id },
      data: { approvalStatus, isActive },
    });
  }

  setStatus(id: number, status: ApprovalStatus, isActive: boolean) {
    return this.prisma.offer.update({
      where: { id },
      data: { approvalStatus: status, isActive },
    });
  }

  async retire(id: number) {
    const offer = await this.prisma.offer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Offer not found');
    return this.prisma.offer.update({
      where: { id },
      data: { isActive: false },
    });
  }

  removeAdmin(id: number) {
    return this.retire(id);
  }
}