import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CategoryView } from '@tedi/shared';
import { CategoriesService } from './categories.service';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  // We are using public decorator since visitors can browse categories too
  @Public()
  @Get()
  @ApiOperation({ summary: 'All event categories' })
  findAll(): Promise<CategoryView[]> {
    return this.categories.findAll();
  }
}