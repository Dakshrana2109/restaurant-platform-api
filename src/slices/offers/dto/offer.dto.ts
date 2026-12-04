import { OfferType } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateOfferDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  code?: string;

  @IsEnum(OfferType)
  type!: OfferType;

  @IsNumber()
  @Min(0)
  value!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minOrder?: number;

  @IsDateString()
  validFrom!: string;

  @IsDateString()
  validTo!: string;
}

export class VendorCreateOfferDto extends CreateOfferDto {
  @IsInt()
  outletId!: number;
}