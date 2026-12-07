import { Module } from '@nestjs/common';
import { CartModule } from '../cart/cart.module';
import { RealtimeModule } from '../../realtime/realtime.module';
import {
  CustomerOrdersController,
  VendorOrdersController,
} from './orders.controller';
import { OrdersService } from './orders.service';
import { RiderController } from './rider.controller';
import { RiderService } from './rider.service';
import { VendorOrdersService } from './vendor-orders.service';

@Module({
  imports: [CartModule, RealtimeModule],
  controllers: [
    CustomerOrdersController,
    VendorOrdersController,
    RiderController,
  ],
  providers: [OrdersService, VendorOrdersService, RiderService],
  exports: [OrdersService, VendorOrdersService, RiderService],
})
export class OrdersModule {}
