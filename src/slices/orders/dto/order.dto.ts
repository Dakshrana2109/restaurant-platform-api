import { OrderStatus, PaymentMethod } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class PlaceOrderDto {
  @IsInt()
  cartId!: number;

  @IsString()
  @IsNotEmpty()
  deliveryAddress!: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  deliveryLat!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  deliveryLng!: number;

  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;
}

export class ListOrdersDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}

export class VendorStatusDto {
  @IsIn([
    OrderStatus.ACCEPTED,
    OrderStatus.REJECTED,
    OrderStatus.PREPARING,
    OrderStatus.READY,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.DELIVERED,
  ])
  status!: OrderStatus;
}