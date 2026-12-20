import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Role, type CreateSpecializationInput, type SpecializationDto } from '@hypoxy/contracts';
import { Roles, trimValue } from '@hypoxy/nest-common';
import { SpecializationsService } from './specializations.service';
import { toSpecializationDto } from './specialization.entity';

/** Exported for its test. Trimmed before the checks, so a name of spaces only is empty. */
export class CreateSpecializationDto implements CreateSpecializationInput {
  @Transform(trimValue)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;
}

@ApiTags('specializations')
@Controller('specializations')
export class SpecializationsController {
  constructor(private readonly service: SpecializationsService) {}

  @Get()
  @Roles(Role.Admin, Role.Doctor)
  async findAll(): Promise<SpecializationDto[]> {
    return (await this.service.findAll()).map(toSpecializationDto);
  }

  @Post()
  @Roles(Role.Admin)
  async create(@Body() dto: CreateSpecializationDto): Promise<SpecializationDto> {
    return toSpecializationDto(await this.service.create(dto.name));
  }

  @Delete(':id')
  @Roles(Role.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
