import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role, type DoctorProfileDto, type UserDto } from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { UsersService } from './users.service';
import { CreateStaffUserDto, ListUsersQueryDto, UpdateStaffUserDto } from './dto/user.dto';
import { toDoctorProfileDto, toUserDto } from './user.entity';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @Roles(Role.Admin, Role.Doctor, Role.Patient)
  async me(@CurrentUser() user: AuthUser): Promise<UserDto> {
    return toUserDto(await this.users.findOne(user.id));
  }

  @Get(':id/profile')
  @Roles(Role.Doctor, Role.Patient)
  async doctorProfile(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() caller: AuthUser,
  ): Promise<DoctorProfileDto> {
    return toDoctorProfileDto(await this.users.findDoctorFor(id, caller));
  }

  @Get()
  @Roles(Role.Admin)
  async findStaff(@Query() query: ListUsersQueryDto): Promise<UserDto[]> {
    return (await this.users.findStaff(query.role)).map(toUserDto);
  }

  @Post()
  @Roles(Role.Admin)
  async create(@Body() dto: CreateStaffUserDto): Promise<UserDto> {
    return toUserDto(await this.users.createStaff(dto));
  }

  @Patch(':id')
  @Roles(Role.Admin)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffUserDto,
  ): Promise<UserDto> {
    return toUserDto(await this.users.updateStaff(id, dto));
  }

  @Delete(':id')
  @Roles(Role.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser): Promise<void> {
    return this.users.removeStaff(id, actor);
  }
}
