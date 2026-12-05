import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import {
  AdminPayrollController,
  VendorPayrollController,
} from './payroll.controller';
import { PayrollService } from './payroll.service';

@Module({
  imports: [SettingsModule],
  controllers: [
    VendorPayrollController,
    AdminPayrollController,
  ],
  providers: [PayrollService],
})
export class PayrollModule {}
