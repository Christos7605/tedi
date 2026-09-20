import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

// Optional hyper-parameter overrides and checks for a training run
export class TrainDto {
  @ApiPropertyOptional({ default: 16 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  numFactors?: number;

  @ApiPropertyOptional({ default: 0.015 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.0001)
  @Max(1)
  learningRate?: number;

  @ApiPropertyOptional({ default: 0.02 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  regularization?: number;

  @ApiPropertyOptional({ default: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2000)
  epochs?: number;

  @ApiPropertyOptional({ default: 42 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  seed?: number;
}