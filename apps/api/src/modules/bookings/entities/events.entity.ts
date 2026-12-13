/**
 * Compatibility re-export while the event entity lives in the events module.
 *
 * Existing bookings code and the user-owned ticket-type entity still import this path.
 * Keeping a re-export here avoids duplicating the TypeORM entity and leaves the canonical
 * definition in `modules/events/entity/events.entity.ts`.
 */
export { EventEntity } from '../../events/entity/events.entity';
