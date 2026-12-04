import { Module } from '@nestjs/common';
import { AdminOutletController } from './admin-outlet.controller';
import { OutletService } from './outlet.service';
import { VendorOutletController } from './vendor-outlet.controller';

@Module({
  controllers: [VendorOutletController, AdminOutletController],
  providers: [OutletService],
  exports: [OutletService],
})
export class OutletModule {}