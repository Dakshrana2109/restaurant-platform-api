import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { UpdateSettingsDto } from './dto/settings.dto';

export interface Settings {
  commissionRate: number;
  deliveryFee: number;
  operatingOpen: string;
  operatingClose: string;
  chatbotEnabled: boolean;
  reviewsEnabled: boolean;
  offersEnabled: boolean;
  riderMapEnabled: boolean;
  riderSpeedKmh: number;
}

// Used when the admin has not set a value yet.
const DEFAULTS: Record<string, string> = {
  commissionRate: '10',
  deliveryFee: '0',
  operatingOpen: '00:00',
  operatingClose: '23:59',
  chatbotEnabled: 'true',
  reviewsEnabled: 'true',
  offersEnabled: 'true',
  riderMapEnabled: 'true',
  riderSpeedKmh: '30',
};

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async all(): Promise<Settings> {
    const rows = await this.prisma.platformSetting.findMany();
    const raw: Record<string, string> = { ...DEFAULTS };
    for (const row of rows) raw[row.key] = row.value;
    return {
      commissionRate: Number(raw.commissionRate),
      deliveryFee: Number(raw.deliveryFee),
      operatingOpen: raw.operatingOpen,
      operatingClose: raw.operatingClose,
      chatbotEnabled: raw.chatbotEnabled === 'true',
      reviewsEnabled: raw.reviewsEnabled === 'true',
      offersEnabled: raw.offersEnabled === 'true',
      riderMapEnabled: raw.riderMapEnabled === 'true',
      riderSpeedKmh: Number(raw.riderSpeedKmh),
    };
  }

  // Everything except the commission rate, which only admins may see.
  async publicView() {
    const s = await this.all();
    return {
      deliveryFee: s.deliveryFee,
      operatingOpen: s.operatingOpen,
      operatingClose: s.operatingClose,
      chatbotEnabled: s.chatbotEnabled,
      reviewsEnabled: s.reviewsEnabled,
      offersEnabled: s.offersEnabled,
      riderMapEnabled: s.riderMapEnabled,
    };
  }

  async update(adminId: number, dto: UpdateSettingsDto) {
    const entries = Object.entries(dto).filter(([, v]) => v !== undefined);
    await this.prisma.$transaction(
      entries.map(([key, value]) =>
        this.prisma.platformSetting.upsert({
          where: { key },
          update: { value: String(value), updatedBy: adminId },
          create: { key, value: String(value), updatedBy: adminId },
        }),
      ),
    );
    return this.all();
  }
}