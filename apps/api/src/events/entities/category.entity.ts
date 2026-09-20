import { Column, Entity, Index, ManyToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Event } from './event.entity';

// Maps the class to categories table end inherits the 3 fields from BaseEntity
@Entity('categories')
export class Category extends BaseEntity {
  // Database index on category slug for fast lookup
  @Index('uq_categories_slug', { unique: true })
  @Column({ type: 'varchar', length: 60 })
  slug!: string;

  // Database index on category name for fast lookup
  @Index('uq_categories_name', { unique: true })
  @Column({ type: 'varchar', length: 100 })
  name!: string;

  // Option to display greek name of category
  @Column({ type: 'varchar', length: 100, nullable: true })
  nameEl!: string | null;

  // An event can belong to many categories and a category can be assigned to many events
  @ManyToMany(() => Event, (event) => event.categories)
  events!: Event[];
}