/**
 * Compatibility re-export for the event/ticket-type relation.
 *
 * The canonical ticket-type entity remains in the bookings module for now. The event
 * entity imports this path, so re-exporting the existing class keeps a single TypeORM
 * entity instead of creating a duplicate table mapping.
 */
export { TicketTypeEntity } from '../../bookings/entities/ticketTypes.entity';
