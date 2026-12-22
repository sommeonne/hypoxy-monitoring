import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Role, concludeSession, type ConclusionDto } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { ConcludeDto } from '../analysis/dto/analysis.dto';

/** Service-to-service routes. The gateway never proxies `/internal`. */
@ApiExcludeController()
@Controller('internal')
@Roles(Role.Service)
export class InternalController {
  @Post('conclude')
  @HttpCode(HttpStatus.OK)
  conclude(@Body() input: ConcludeDto): ConclusionDto {
    return { conclusion: concludeSession(input) };
  }
}
