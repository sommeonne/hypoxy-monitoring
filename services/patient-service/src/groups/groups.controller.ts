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
import { IsInt, Max, Min } from 'class-validator';
import { Role, type CreateGroupInput, type GroupDto } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { GroupsService } from './groups.service';
import { toGroupDto } from './group.entity';

class CreateGroupDto implements CreateGroupInput {
  @IsInt()
  @Min(1)
  @Max(999)
  number!: number;
}

@ApiTags('groups')
@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  @Roles(Role.Admin, Role.Doctor)
  async findAll(): Promise<GroupDto[]> {
    return (await this.groups.findAll()).map(toGroupDto);
  }

  @Post()
  @Roles(Role.Admin)
  async create(@Body() dto: CreateGroupDto): Promise<GroupDto> {
    return toGroupDto(await this.groups.create(dto.number));
  }

  @Delete(':id')
  @Roles(Role.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.groups.remove(id);
  }
}
