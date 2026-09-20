import { Controller, Get } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { HealthResponse } from '@tedi/shared';
import { Public } from '../common/decorators/public.decorator';

@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // Endpoint declared public as anyone should be able to access it, related to the health
  // of the database connection
  @Public()
  @Get()
  async check(): Promise<HealthResponse> {
    let database: HealthResponse['database'] = 'disconnected';
    try {
      await this.dataSource.query('SELECT 1');
      database = 'connected';
    } catch {
      database = 'disconnected';
    }
    return { status: 'ok', database, timestamp: new Date().toISOString() };
  }
}