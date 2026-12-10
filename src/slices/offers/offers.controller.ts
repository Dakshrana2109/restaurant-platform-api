import { UseInterceptors } from '@nestjs/common';
import { AuditInterceptor } from '../../shared/interceptors/audit.interceptor';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApprovalStatus, Role } from '@prisma/client';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { ListVendorsDto } from '../admin/dto/list-vendors.dto';
import { CreateOfferDto, VendorCreateOfferDto } from './dto/offer.dto';
import { OffersService } from './offers.service';

@Roles(Role.VENDOR)
@Controller('vendor/offers')
export class VendorOffersController {
  constructor(private readonly offers: OffersService) {}

  @Post()
  create(@CurrentUser() u: JwtPayload, @Body() dto: VendorCreateOfferDto) {
    return this.offers.vendorCreate(u.sub, dto);
  }

  @Get()
  list(@CurrentUser() u: JwtPayload) {
    return this.offers.vendorList(u.sub);
  }
}

@Roles(Role.ADMIN)
@UseInterceptors(AuditInterceptor)
@Controller('admin/offers')
export class AdminOffersController {
  constructor(private readonly offers: OffersService) {}

  @Post()
  create(@CurrentUser() u: JwtPayload, @Body() dto: CreateOfferDto) {
    return this.offers.adminCreate(u.sub, dto);
  }

  @Get()
  list(@Query() q: ListVendorsDto) {
    return this.offers.adminList(q.status);
  }

  @Patch(':id/approve')
  approve(@Param('id', ParseIntPipe) id: number) {
    return this.offers.setApproval(id, ApprovalStatus.APPROVED);
  }

  @Patch(':id/reject')
  reject(@Param('id', ParseIntPipe) id: number) {
    return this.offers.setApproval(id, ApprovalStatus.REJECTED);
  }

  @Patch(':id/retire')
  retire(@Param('id', ParseIntPipe) id: number) {
    return this.offers.retire(id);
  }
}