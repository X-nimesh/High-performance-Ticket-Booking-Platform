import { Injectable, NotImplementedException } from '@nestjs/common';
import type { CreateBookingDto } from './dto/create-booking.dto';

/**
 * Booking engine shell.
 *
 * AI assistance has deliberately stopped at the API contract. The human owner must add
 * the database schema, transaction boundary, concurrency control, idempotency handling,
 * payment behaviour, and business metric recording.
 */
@Injectable()
export class BookingsService {
  async createBooking(_dto: CreateBookingDto): Promise<never> {
    // #nimesh_here
    // TODO: Implement the booking transaction, inventory update, idempotency handling,
    // and double-booking protection in the database.
    // TODO: Record metrics at the appropriate business transaction boundaries.
    // #nimesh_end_here
    throw new NotImplementedException(
      'Booking engine is reserved for human implementation. See docs/HUMAN_IMPLEMENTATION.md.',
    );
  }
}
