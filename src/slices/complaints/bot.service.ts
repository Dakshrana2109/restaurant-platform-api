import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { ComplaintsService } from './complaints.service';
import { BotMessageDto } from './dto/complaint.dto';

interface Topic {
  label: string;
  subject: string;
  question: string;
  needsOrder: boolean;
}

// The decision tree: topic, then order (if needed), then details, then a ticket.
const TREE: Record<string, Topic> = {
  LATE_ORDER: {
    label: 'My order is late',
    subject: 'Late order',
    question: 'Sorry about the delay. How long have you been waiting?',
    needsOrder: true,
  },
  WRONG_ITEM: {
    label: 'Wrong or missing item',
    subject: 'Wrong or missing item',
    question: 'Sorry about that. What was wrong or missing?',
    needsOrder: true,
  },
  PAYMENT_REFUND: {
    label: 'Payment or refund',
    subject: 'Payment or refund',
    question: 'Please describe the payment or refund problem.',
    needsOrder: true,
  },
  FOOD_QUALITY: {
    label: 'Food quality',
    subject: 'Food quality',
    question: 'Sorry to hear that. What was the problem with the food?',
    needsOrder: true,
  },
  OTHER: {
    label: 'Something else',
    subject: 'Other',
    question: 'Please tell me what happened.',
    needsOrder: false,
  },
};

@Injectable()
export class BotService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly complaints: ComplaintsService,
  ) {}

  async respond(customerId: number, dto: BotMessageDto) {
    // The admin can switch the bot off in the platform settings.
    if (!(await this.settings.all()).chatbotEnabled) {
      throw new ForbiddenException(
        'The support chat is switched off. Please use the complaint form.',
      );
    }

    if (!dto.topic) {
      return {
        step: 'TOPIC',
        message: 'Hi! I am the support assistant. What do you need help with?',
        options: Object.entries(TREE).map(([topic, t]) => ({
          topic,
          label: t.label,
        })),
      };
    }

    const entry = Object.entries(TREE).find(([key]) => key === dto.topic);
    if (!entry) throw new NotFoundException('Unknown topic');
    const t = entry[1];

    if (t.needsOrder && dto.orderId === undefined) {
      const orders = await this.prisma.order.findMany({
        where: { customerId },
        orderBy: { placedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          status: true,
          total: true,
          placedAt: true,
          outlet: { select: { name: true } },
        },
      });
      return {
        step: 'ORDER',
        topic: dto.topic,
        message: 'Which order is this about? Send its number as orderId.',
        orders,
      };
    }

    if (!dto.details) {
      return {
        step: 'DETAILS',
        topic: dto.topic,
        orderId: dto.orderId ?? null,
        message: t.question,
      };
    }

    const ticket = await this.complaints.create(
      customerId,
      { subject: t.subject, description: dto.details, orderId: dto.orderId },
      'bot',
    );
    const reply =
      'Thank you. I created ticket number ' +
      ticket.id +
      '. An admin will review it and reply here.';
    await this.complaints.botSay(ticket.id, reply);
    return {
      step: 'DONE',
      message: reply,
      complaint: await this.complaints.getMine(customerId, ticket.id),
    };
  }
}