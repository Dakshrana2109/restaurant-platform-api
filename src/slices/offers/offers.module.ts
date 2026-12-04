import { Module } from '@nestjs/common';
import {
  AdminOffersController,
  VendorOffersController,
} from './offers.controller';
import { OffersService } from './offers.service';

@Module({
  controllers: [VendorOffersController, AdminOffersController],
  providers: [OffersService],
  exports: [OffersService],
})
export class OffersModule {}