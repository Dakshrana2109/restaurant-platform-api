import { Module } from '@nestjs/common';
import { CartModule } from '../cart/cart.module';
import {
  CustomerOrdersController,
  VendorOrdersController,
} from './orders.controller';
import { OrdersService } from './orders.service';
import { VendorOrdersService } from './vendor-orders.service';

@Module({
  imports: [CartModule],
  controllers: [CustomerOrdersController, VendorOrdersController],
  providers: [OrdersService, VendorOrdersService],
  exports: [OrdersService, VendorOrdersService],
})
export class OrdersModule {}