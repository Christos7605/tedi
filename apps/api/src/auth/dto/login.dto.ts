import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

// Necessary checks happening before executing the endpoint functions for the username and password fields
export class LoginDto {
  @ApiProperty()
  @IsString()
  @MinLength(1, { message: 'Username is required' })
  username!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1, { message: 'Password is required' })
  password!: string;
}