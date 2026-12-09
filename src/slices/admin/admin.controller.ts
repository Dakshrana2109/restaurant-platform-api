import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../../shared/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { ListVendorsDto } from './dto/list-vendors.dto';
import { RejectVendorDto } from './dto/reject-vendor.dto';

// Every door in this file is for admins only.
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('vendors')
  listVendors(@Query() query: ListVendorsDto) {
    return this.admin.listVendors(query.status);
  }

  @Patch('vendors/:id/approve')
  approveVendor(@Param('id', ParseIntPipe) id: number) {
    return this.admin.approveVendor(id);
  }

  @Patch('vendors/:id/reject')
  rejectVendor(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectVendorDto,
  ) {
    return this.admin.rejectVendor(id, dto.reason);
  }

  @Patch('vendors/:id/suspend')
  suspendVendor(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectVendorDto,
  ) {
    return this.admin.suspendVendor(id, dto.reason);
  }

  @Patch('vendors/:id/unsuspend')
  unsuspendVendor(@Param('id', ParseIntPipe) id: number) {
    return this.admin.unsuspendVendor(id);
  }

  @Get('customers')
  listCustomers() {
    return this.admin.listCustomers();
  }

  @Get('customers/:id/orders')
  customerOrders(@Param('id', ParseIntPipe) id: number) {
    return this.admin.customerOrders(id);
  }

  @Get('stats')
  stats() {
    return this.admin.stats();
  }}
