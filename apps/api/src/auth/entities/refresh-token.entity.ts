import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';

// Maps the class to table refresh_tokens and inherit the 3 fields from BaseEntity
@Entity('refresh_tokens')
@Index('idx_refresh_tokens_user', ['userId'])
export class RefreshToken extends BaseEntity {
  // Database index on unique tokenHash for fast lookup
  @Index('uq_refresh_tokens_hash', { unique: true })
  @Column({ type: 'varchar', length: 128 })
  tokenHash!: string;

  // User who holds the token
  @Column({ type: 'uuid' })
  userId!: string;

  // A user can hold many tokens
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @Column({ type: 'varchar', length: 45, nullable: true })
  createdByIp!: string | null;
}