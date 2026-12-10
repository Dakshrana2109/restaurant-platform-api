import { BadRequestException } from '@nestjs/common';
import { ForbiddenException as ForbiddenEx } from '@nestjs/common';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, Role, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from '../../shared/prisma/prisma.service';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { CreateAdminDto } from './dto/create-admin.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const REFRESH_DAYS = 7;

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) { }

  // On startup: if there is no admin yet, create the first one from .env
  async onModuleInit(): Promise<void> {
    const admins = await this.prisma.user.count({ where: { role: Role.ADMIN } });
    if (admins > 0) return;

    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) {
      this.logger.warn(
        'No admin exists. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env and restart.',
      );
      return;
    }
    await this.prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash: await bcrypt.hash(password, 10),
        name: 'Platform Admin',
        role: Role.ADMIN,
      },
    });
    this.logger.log(`First admin created: ${email}`);
  }

  // AUTH-01 / AUTH-02: register as CUSTOMER or VENDOR
  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Email is already registered');

    const data: Prisma.UserCreateInput = {
      email,
      passwordHash: await bcrypt.hash(dto.password, 10),
      name: dto.name,
      phone: dto.phone,
      role: dto.role === 'VENDOR' ? Role.VENDOR : Role.CUSTOMER,
    };
    if (dto.role === 'VENDOR') {
      // Vendor starts as PENDING until an admin approves (ADM-01)
      data.vendorProfile = {
        create: {
          businessName: dto.businessName ?? '',
          documents: dto.documents ?? [],
        },
      };
    }

    const user = await this.prisma.user.create({ data });
    return this.buildAuthResponse(user);
  }

  // AUTH-02: only an admin can create another admin
  async listAdmins() {
    return this.prisma.user.findMany({
      where: { role: Role.ADMIN },
      select: { id: true, name: true, email: true, status: true, createdAt: true, isManager: true, permissions: true },
      orderBy: { id: 'asc' },
    });
  }

  async createAdmin(dto: CreateAdminDto, actorId?: number) {
    if (actorId !== undefined) {
      const main = await this.prisma.user.findFirst({ where: { role: Role.ADMIN }, orderBy: { id: 'asc' } });
      if (main && main.id !== actorId) throw new ForbiddenEx('Only the main admin can create admins');
    }
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Email is already registered');

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(dto.password, 10),
        name: dto.name,
        role: Role.ADMIN,
      },
    });
    return this.sanitize(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });
    const valid = user && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('This account is not active');
    }
    return this.buildAuthResponse(user);
  }

  // AUTH-03: refresh tokens rotate. Each one works only once.
  async refresh(refreshToken: string) {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = sha256(refreshToken);

    // Cancel the ticket in ONE step, only if it is still unused and not expired.
    // The database lets only one request win, even if two arrive together.
    const claimed = await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { revokedAt: new Date() },
    });

    if (claimed.count === 0) {
      const existing = await this.prisma.refreshToken.findFirst({
        where: { tokenHash, userId: payload.sub },
      });
      if (existing?.revokedAt) {
        // An old token was used again: possible theft, so log out everywhere.
        await this.prisma.refreshToken.updateMany({
          where: { userId: payload.sub, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        throw new UnauthorizedException('Refresh token already used');
      }
      throw new UnauthorizedException('Refresh token expired');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account not available');
    }
    return this.buildAuthResponse(user);
  }

  async logout(userId: number, refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, tokenHash: sha256(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { message: 'Logged out' };
  }

  async me(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { vendorProfile: true },
    });
    if (!user) throw new UnauthorizedException('User not found');
    return { ...this.sanitize(user), vendorProfile: user.vendorProfile };
  }

  // ───────── helpers ─────────
  private sanitize(user: {
    id: number;
    email: string;
    name: string;
    role: Role;
    status: UserStatus;
    theme: string;
  }) {
    const { id, email, name, role, status, theme } = user;
    return { id, email, name, role, status, theme };
  }

  private async buildAuthResponse(user: {
    id: number;
    email: string;
    name: string;
    role: Role;
    status: UserStatus;
    theme: string;
  }) {
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };

    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: '15m',
    });
    const refreshToken = await this.jwt.signAsync(
      { ...payload, jti: randomUUID() },
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      },
    );

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000),
      },
    });

    return { user: this.sanitize(user), accessToken, refreshToken };
  }

  async forgot(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user) return { message: 'If the email exists, a reset link has been created' };
    const token = randomUUID();
    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) },
    });
    return { message: 'Reset link created (demo mode: no email is sent)', resetToken: token };
  }

  async reset(token: string, password: string) {
    const row = await this.prisma.passwordResetToken.findFirst({
      where: { tokenHash: sha256(token), usedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!row) throw new BadRequestException('Reset link is invalid or expired');
    await this.prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await bcrypt.hash(password, 10) } });
    await this.prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } });
    await this.prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    return { message: 'Password updated. You can log in now.' };
  }

  async notices(userId: number) {
    return this.prisma.notification.findMany({ where: { userId }, orderBy: { id: 'desc' }, take: 30 });
  }

  async readNotices(userId: number) {
    await this.prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });
    return { message: 'ok' };
  }}
