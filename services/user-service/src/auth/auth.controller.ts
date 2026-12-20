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
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import type { Request, Response } from 'express';
import {
  RegistrationMode,
  USER_ROLES,
  type AuthConfigDto,
  type DemoLoginInput,
  type DoctorOptionDto,
  type ExchangeCodeInput,
  type ReadRegistrationTicketInput,
  type RegisterPatientInput,
  type RegistrationTicketDto,
  type TokenResponse,
  type UserRole,
} from '@hypoxy/contracts';
import { PatientProfileDto, Public, notNull } from '@hypoxy/nest-common';
import { AuthService } from './auth.service';
import { GoogleAuthGuard, GoogleEnabledGuard } from './google-auth.guard';
import { UnregisteredGoogleUser } from './google.strategy';
import { RegistrationService } from './registration.service';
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

class ReadTicketDto implements ReadRegistrationTicketInput {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  ticket!: string;
}

class RegisterPatientDto extends PatientProfileDto implements RegisterPatientInput {
  @IsUUID()
  doctorId!: string;

  @IsOptional()
  @ValidateIf(notNull)
  @IsString()
  @MaxLength(128)
  ticket?: string | null;
}

@ApiTags('auth')
@Controller('auth')
@Public()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly registration: RegistrationService,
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
    if (req.user instanceof User) {
      res.redirect(`${frontendUrl}/auth/callback?code=${this.auth.createCode(req.user)}`);
      return;
    }
    if (
      req.user instanceof UnregisteredGoogleUser &&
      this.registration.mode() === RegistrationMode.Google
    ) {
      const ticket = this.registration.createTicket(req.user.profile);
      if (ticket !== null) {
        res.redirect(`${frontendUrl}/register?ticket=${ticket}`);
        return;
      }
    }
    res.redirect(`${frontendUrl}/login?error=not_registered`);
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

  @Get('registration/doctors')
  doctors(): Promise<DoctorOptionDto[]> {
    return this.registration.doctorOptions();
  }

  @Post('registration/ticket')
  @HttpCode(HttpStatus.OK)
  readTicket(@Body() dto: ReadTicketDto): RegistrationTicketDto {
    return this.registration.readTicket(dto.ticket);
  }

  @Post('register')
  register(@Body() dto: RegisterPatientDto): Promise<TokenResponse> {
    return this.registration.register(dto);
  }
}
