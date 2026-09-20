import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

// Base entity abstract class that cannot be created but used in other classes
export abstract class BaseEntity {
  // Primary uuid key
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // createdAt column
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  // updatedAt column
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}