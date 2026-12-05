import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import { UpdateProfileDto } from './dto/profile.dto';
import { ProfileService } from './profile.service';

// Any logged-in user can see and edit their own profile and theme.
@Controller('profile')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  get(@CurrentUser() u: JwtPayload) {
    return this.profile.getProfile(u.sub);
  }

  @Patch()
  update(@CurrentUser() u: JwtPayload, @Body() dto: UpdateProfileDto) {
    return this.profile.updateProfile(u.sub, dto);
  }
}

@Roles(Role.CUSTOMER)
@Controller('customer/addresses')
export class AddressesController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  list(@CurrentUser() u: JwtPayload) {
    return this.profile.listAddresses(u.sub);
  }

  @Post()
  create(@CurrentUser() u: JwtPayload, @Body() dto: CreateAddressDto) {
    return this.profile.createAddress(u.sub, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() u: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.profile.updateAddress(u.sub, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() u: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.profile.deleteAddress(u.sub, id);
  }
}