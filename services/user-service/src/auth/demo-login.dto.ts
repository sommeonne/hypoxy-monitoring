import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, ValidateBy, ValidateIf, type ValidationArguments } from 'class-validator';
import { USER_ROLES, type DemoLoginInput, type UserRole } from '@hypoxy/contracts';
import { lowerTrimValue } from '@hypoxy/nest-common';

function IsOnlyOneOfRoleAndEmail(): PropertyDecorator {
  return ValidateBy({
    name: 'isOnlyOneOfRoleAndEmail',
    validator: {
      validate: (_value: unknown, args?: ValidationArguments) =>
        args?.object instanceof DemoLoginDto &&
        (args.object.role === undefined) !== (args.object.email === undefined),
      defaultMessage: () => 'Send either a role or an email',
    },
  });
}

export class DemoLoginDto implements DemoLoginInput {
  @ApiPropertyOptional({ enum: USER_ROLES })
  @ValidateIf((dto: DemoLoginDto) => dto.role !== undefined || dto.email === undefined)
  @IsOnlyOneOfRoleAndEmail()
  @IsIn(USER_ROLES)
  role?: UserRole;

  /** Any existing account. The end-to-end tests sign in with it as the people they create. */
  @ApiPropertyOptional()
  @Transform(lowerTrimValue)
  @ValidateIf((dto: DemoLoginDto) => dto.email !== undefined)
  @IsEmail()
  email?: string;
}
