import { Module } from '@nestjs/common';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';
import { AddressesController, ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

@Module({
  controllers: [ProfileController, AddressesController, AccountController],
  providers: [ProfileService, AccountService],
})
export class ProfileModule {}