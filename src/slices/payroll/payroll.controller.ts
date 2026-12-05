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
@Controller('admin/payroll')
export class AdminPayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get('vendors')
  vendors() {
    return this.payroll.adminVendorSummary();
  }

  @Post('batches')
  createBatch(
    @CurrentUser() u: JwtPayload,
    @Body() dto: CreateBatchDto,
  ) {
    return this.payroll.createBatch(
      u.sub,
      dto.periodStart,
      dto.periodEnd,
    );
  }
}

@Roles(Role.VENDOR)
@Controller('vendor')
export class VendorPayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get('earnings')
  earnings(@CurrentUser() u: JwtPayload) {
    return { vendorUserId: u.sub };
  }
}

