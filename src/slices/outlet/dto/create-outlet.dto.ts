import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateOutletDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  address!: string;

  @IsString()
  @IsNotEmpty()
  cuisine!: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  @IsNumber()
  @Min(0.1)
  @Max(100)
  deliveryRadiusKm!: number;

  @IsOptional()
  @Matches(TIME, { message: 'openTime must look like 09:00' })
  openTime?: string;

  @IsOptional()
  @Matches(TIME, { message: 'closeTime must look like 22:00' })
  closeTime?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photos?: string[];
}