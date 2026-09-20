import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Event } from '../../events/entities/event.entity';
import { RecommendationModel } from './recommendation-model.entity';

// Maps the class to event_factors table and inherits the 3 fields from BaseEntity
@Entity('event_factors')
@Unique('uq_event_factors_model_event', ['modelId', 'eventId'])
@Index('idx_event_factors_model', ['modelId'])
export class EventFactor extends BaseEntity {
  // Id of the model
  @Column({ type: 'uuid' })
  modelId!: string;

  // There can be many event factors associated with a recommendation model
  @ManyToOne(() => RecommendationModel, (model) => model.eventFactors, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'model_id' })
  model!: RecommendationModel;

  // Id of the event
  @Column({ type: 'uuid' })
  eventId!: string;

  // There can be many factors associated with an event
  @ManyToOne(() => Event, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event!: Event;

  // q_i parameter, where length equals model.numFactors
  @Column({ type: 'double precision', array: true })
  factors!: number[];

  // b_i parameter
  @Column({ type: 'double precision', default: 0 })
  bias!: number;
}