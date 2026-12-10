import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class OpenCartDto {
  @IsInt()
  outletId!: number;
}

export class AddItemDto {
  @IsInt()
  dishId!: number;

  @IsInt()
  @Min(1)
  @Max(50)
  quantity!: number;

  @IsOptional()
  @IsString()
  variant?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  addOns?: string[];
}

export class UpdateItemDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  quantity?: number;

  @IsOptional()
  @IsString()
  variant?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  addOns?: string[];
}

export class ApplyOfferDto {
  @IsString()
  @IsNotEmpty()
  code!: string;
}

