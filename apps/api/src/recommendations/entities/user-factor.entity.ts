import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';
import { RecommendationModel } from './recommendation-model.entity';

/** Latent vector p_u and bias b_u for one user, under one model version. */
// Maps the class to user_factors table and inherits the 3 fields from BaseEntity
@Entity('user_factors')
@Unique('uq_user_factors_model_user', ['modelId', 'userId'])
@Index('idx_user_factors_model', ['modelId'])
export class UserFactor extends BaseEntity {
  // Id of the model
  @Column({ type: 'uuid' })
  modelId!: string;

  // There can be many user factors associated with the same recommendation model
  @ManyToOne(() => RecommendationModel, (model) => model.userFactors, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'model_id' })
  model!: RecommendationModel;

  // Id of the user
  @Column({ type: 'uuid' })
  userId!: string;

  // There can be many user factors associated with the same user
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  // p_u parameter, where length equals model.numFactors
  @Column({ type: 'double precision', array: true })
  factors!: number[];

  // parameter b_u
  @Column({ type: 'double precision', default: 0 })
  bias!: number;
}