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
  @IsArray()
  @IsString({ each: true })
  addOns?: string[];
}

export class UpdateItemDto {
  @IsInt()
  @Min(1)
  @Max(50)
  quantity!: number;
}

export class ApplyOfferDto {
  @IsString()
  @IsNotEmpty()
  code!: string;
}