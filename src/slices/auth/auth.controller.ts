import { ForgotDto, ResetDto } from './dto/reset.dto';
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../shared/decorators/current-user.decorator';
import { Public } from '../../shared/decorators/public.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import type { JwtPayload } from '../../shared/types/jwt-payload';
import { AuthService } from './auth.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) { }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(200)
  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @HttpCode(200)
  @Post('logout')
  logout(@CurrentUser() user: JwtPayload, @Body() dto: RefreshDto) {
    return this.auth.logout(user.sub, dto.refreshToken);
  }

  @Get('me')
  me(@CurrentUser() user: JwtPayload) {
    return this.auth.me(user.sub);
  }

  @Roles(Role.ADMIN)
  @Get('admins')
  listAdmins() {
    return this.auth.listAdmins();
  }

  @Roles(Role.ADMIN)
  @Post('admins')
  createAdmin(@CurrentUser() user: JwtPayload, @Body() dto: CreateAdminDto) {
    return this.auth.createAdmin(dto, user.sub);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(200)
  @Post('forgot')
  forgot(@Body() dto: ForgotDto) {
    return this.auth.forgot(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(200)
  @Post('reset')
  reset(@Body() dto: ResetDto) {
    return this.auth.reset(dto.token, dto.password);
  }

  @Get('notices')
  notices(@CurrentUser() user: JwtPayload) {
    return this.auth.notices(user.sub);
  }

  @HttpCode(200)
  @Post('notices/read')
  readNotices(@CurrentUser() user: JwtPayload) {
    return this.auth.readNotices(user.sub);
  }}
