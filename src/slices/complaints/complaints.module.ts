import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { BotService } from './bot.service';
import {
  AdminComplaintsController, VendorSupportController,
  CustomerComplaintsController,
} from './complaints.controller';
import { ComplaintsService } from './complaints.service';

@Module({
  imports: [SettingsModule],
  controllers: [CustomerComplaintsController, AdminComplaintsController, VendorSupportController],
  providers: [ComplaintsService, BotService],
})
export class ComplaintsModule {}