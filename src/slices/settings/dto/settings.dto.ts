import {
  IsBoolean,
  IsNumber,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class UpdateSettingsDto {
  // Percentage taken from vendor earnings, for example 12.5.
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  commissionRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  deliveryFee?: number;

  @IsOptional()
  @Matches(TIME, { message: 'operatingOpen must look like 09:00' })
  operatingOpen?: string;

  @IsOptional()
  @Matches(TIME, { message: 'operatingClose must look like 22:00' })
  operatingClose?: string;

  @IsOptional()
  @IsBoolean()
  chatbotEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  reviewsEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  offersEnabled?: boolean;

  // RS-05: switches the rider map widget on or off.
  @IsOptional()
  @IsBoolean()
  riderMapEnabled?: boolean;

  // RS-04: average rider speed, used to work out trip time and ETA.
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(300)
  riderSpeedKmh?: number;
}