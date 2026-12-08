import { Role } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  // Only CUSTOMER or VENDOR can self-register. Admins are created by an admin.
  @IsIn([Role.CUSTOMER, Role.VENDOR])
  role!: 'CUSTOMER' | 'VENDOR';

  // Required only when registering as a vendor.
  @ValidateIf((o: RegisterDto) => o.role === Role.VENDOR)
  @IsString()
  @IsNotEmpty()
  businessName?: string;

  // Links to business documents (licence, ID), for vendors.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  documents?: string[];
}