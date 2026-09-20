import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { CategoryView } from '@tedi/shared';
import { Category } from './entities/category.entity';
import { toCategoryView } from './event.mapper';

@Injectable()
export class CategoriesService {
  constructor(@InjectRepository(Category) private readonly categories: Repository<Category>) {}

  // Function to display all categories sanitized
  async findAll(): Promise<CategoryView[]> {
    const rows = await this.categories.find({ order: { name: 'ASC' } });
    return rows.map(toCategoryView);
  }

  // Function to resolve category ids to entities and reject any that do not exist
  async resolve(ids: string[]): Promise<Category[]> {
    const unique = [...new Set(ids)];
    const found = await this.categories.find({ where: { id: In(unique) } });

    if (found.length !== unique.length) {
      throw new BadRequestException('One or more selected categories do not exist');
    }
    return found;
  }
}