import { UseInterceptors } from '@nestjs/common';
import { AuditInterceptor } from '../../shared/interceptors/audit.interceptor';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApprovalStatus, Role } from '@prisma/client';
import { Roles } from '../../shared/decorators/roles.decorator';
import { ListVendorsDto } from '../admin/dto/list-vendors.dto';
import { UpdateOutletDto } from './dto/update-outlet.dto';
import { OutletService } from './outlet.service';

// Admin doors: every route is for admins only.
@Roles(Role.ADMIN)
@UseInterceptors(AuditInterceptor)
@Controller('admin/outlets')
export class AdminOutletController {
  constructor(private readonly outlets: OutletService) {}

  @Get()
  list(@Query() query: ListVendorsDto) {
    return this.outlets.listAll(query.status);
  }

  @Get(':id')
  getOne(@Param('id', ParseIntPipe) id: number) {
    return this.outlets.getOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOutletDto,
  ) {
    return this.outlets.adminUpdate(id, dto);
  }

  @Patch(':id/approve')
  approve(@Param('id', ParseIntPipe) id: number) {
    return this.outlets.setStatus(id, ApprovalStatus.APPROVED, true);
  }

  @Patch(':id/reject')
  reject(@Param('id', ParseIntPipe) id: number) {
    return this.outlets.setStatus(id, ApprovalStatus.REJECTED, false);
  }

  @Patch(':id/suspend')
  suspend(@Param('id', ParseIntPipe) id: number) {
    return this.outlets.setStatus(id, ApprovalStatus.SUSPENDED, false);
  }

  @Patch(':id/activate')
  activate(@Param('id', ParseIntPipe) id: number) {
    return this.outlets.setActive(id, true);
  }

  @Patch(':id/deactivate')
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.outlets.setActive(id, false);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.outlets.remove(id);
  }
}