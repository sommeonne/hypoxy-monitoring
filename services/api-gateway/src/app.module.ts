import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import {
  DEV_JWT_SECRET,
  HealthModule,
  ServiceClientModule,
  createLoggerModule,
  readSecret,
} from '@hypoxy/nest-common';
import { TokenVerifier } from './auth/token-verifier';
import { ProxyService } from './proxy/proxy.service';
import { EventsGateway } from './realtime/events.gateway';
import { RedisRelay } from './realtime/redis-relay';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    createLoggerModule(),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: readSecret(config, 'JWT_SECRET', DEV_JWT_SECRET),
      }),
    }),
    ServiceClientModule,
    HealthModule,
  ],
  providers: [TokenVerifier, ProxyService, EventsGateway, RedisRelay],
})
export class AppModule {}
