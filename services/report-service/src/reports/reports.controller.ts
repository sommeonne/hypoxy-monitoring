import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Role } from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { ReportsService, type ReportFile } from './reports.service';

class ReportQueryDto {
  /** IANA time zone of the reader, for example Europe/Kyiv. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tz?: string;
}

function download(file: ReportFile): StreamableFile {
  return new StreamableFile(file.content, {
    type: file.contentType,
    disposition: `attachment; filename="${file.fileName}"`,
    length: file.content.length,
  });
}

@ApiTags('reports')
@Controller('reports/session/:id')
@ApiQuery({
  name: 'tz',
  required: false,
  description: 'IANA time zone for dates, e.g. Europe/Kyiv',
})
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('pdf')
  @Roles(Role.Doctor, Role.Patient)
  @ApiProduces('application/pdf')
  async pdf(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Query() query: ReportQueryDto,
  ): Promise<StreamableFile> {
    return download(await this.reports.pdf(id, user, query.tz));
  }

  @Get('excel')
  @Roles(Role.Doctor, Role.Patient)
  @ApiProduces('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  async excel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Query() query: ReportQueryDto,
  ): Promise<StreamableFile> {
    return download(await this.reports.excel(id, user, query.tz));
  }

  @Post('email')
  @Roles(Role.Doctor)
  @HttpCode(HttpStatus.NO_CONTENT)
  email(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Query() query: ReportQueryDto,
  ): Promise<void> {
    return this.reports.email(id, user, query.tz);
  }
}
