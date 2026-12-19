import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import type { Request, Response } from 'express';
import {
  USER_ROLES,
  type AuthConfigDto,
  type DemoLoginInput,
  type ExchangeCodeInput,
  type TokenResponse,
  type UserRole,
} from '@hypoxy/contracts';
import { Public } from '@hypoxy/nest-common';
import { AuthService } from './auth.service';
import { GoogleAuthGuard, GoogleEnabledGuard } from './google-auth.guard';
import { User } from '../users/user.entity';

class ExchangeCodeDto implements ExchangeCodeInput {
  @IsString()
  @IsNotEmpty()
  code!: string;
}

class DemoLoginDto implements DemoLoginInput {
  @IsIn(USER_ROLES)
  role!: UserRole;
}

@ApiTags('auth')
@Controller('auth')
@Public()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Get('config')
  getConfig(): AuthConfigDto {
    return this.auth.getConfig();
  }

  @Get('google')
  @UseGuards(GoogleEnabledGuard, GoogleAuthGuard)
  googleAuth(): void {
    // The guard redirects to Google.
  }

  @Get('google/callback')
  @UseGuards(GoogleEnabledGuard, GoogleAuthGuard)
  googleCallback(@Req() req: Request & { user?: unknown }, @Res() res: Response): void {
    const frontendUrl = this.config.get<string>('FRONTEND_URL', 'http://localhost');
    if (!(req.user instanceof User)) {
      res.redirect(`${frontendUrl}/login?error=not_registered`);
      return;
    }
    res.redirect(`${frontendUrl}/auth/callback?code=${this.auth.createCode(req.user)}`);
  }

  @Post('exchange')
  @HttpCode(HttpStatus.OK)
  exchange(@Body() dto: ExchangeCodeDto): TokenResponse {
    return this.auth.exchangeCode(dto.code);
  }

  @Post('demo')
  @HttpCode(HttpStatus.OK)
  demo(@Body() dto: DemoLoginDto): Promise<TokenResponse> {
    return this.auth.demoLogin(dto.role);
  }
}
