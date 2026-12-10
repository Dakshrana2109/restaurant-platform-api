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
} from '@nestjs/common';
import { PayoutStatus, Role } from '@prisma/client';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { CreateBatchDto } from './dto/create-batch.dto';
import { PayrollService } from './payroll.service';

@Roles(Role.ADMIN)
@UseInterceptors(AuditInterceptor)
@Controller('admin/payroll')
export class AdminPayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get('vendors')
  vendors() {
    return this.payroll.adminVendorSummary();
  }

  @Post('batches')
  createBatch(@CurrentUser() u: JwtPayload, @Body() dto: CreateBatchDto) {
    return this.payroll.createBatch(u.sub, dto.periodStart, dto.periodEnd);
  }

  @Get('batches')
  batches() {
    return this.payroll.listBatches();
  }

  @Get('batches/:id')
  batch(@Param('id', ParseIntPipe) id: number) {
    return this.payroll.getBatch(id);
  }

  @Patch('batches/:id/process')
  process(@Param('id', ParseIntPipe) id: number) {
    return this.payroll.setStatus(id, PayoutStatus.PROCESSED);
  }

  @Patch('batches/:id/pay')
  pay(@Param('id', ParseIntPipe) id: number) {
    return this.payroll.setStatus(id, PayoutStatus.PAID);
  }
}

@Roles(Role.VENDOR)
@Controller('vendor')
export class VendorPayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get('earnings')
  earnings(@CurrentUser() u: JwtPayload) {
    return this.payroll.vendorEarnings(u.sub);
  }

  @Get('payouts')
  payouts(@CurrentUser() u: JwtPayload) {
    return this.payroll.vendorPayouts(u.sub);
  }
}