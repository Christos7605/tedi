import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { UserStatus } from '@tedi/shared';
import { PaginationDto } from '../../common/dto/pagination.dto';

// Checks to make on the user status and search text when the admin filters the users
export class UserQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({ description: 'Matches username, name, or email' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}