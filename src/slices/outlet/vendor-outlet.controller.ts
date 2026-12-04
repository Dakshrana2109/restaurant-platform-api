import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { CreateOutletDto } from './dto/create-outlet.dto';
import { UpdateOutletDto } from './dto/update-outlet.dto';
import { OutletService } from './outlet.service';

// Vendor doors: every route is for vendors only.
@Roles(Role.VENDOR)
@Controller('vendor/outlets')
export class VendorOutletController {
  constructor(private readonly outlets: OutletService) {}

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateOutletDto) {
    return this.outlets.create(user.sub, dto);
  }

  @Get()
  listMine(@CurrentUser() user: JwtPayload) {
    return this.outlets.listMine(user.sub);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOutletDto,
  ) {
    return this.outlets.updateMine(user.sub, id, dto);
  }
}