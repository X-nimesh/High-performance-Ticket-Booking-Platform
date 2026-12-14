import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type { CreateBookingDto } from './dto/create-booking.dto';
import { BookingEntity } from './entities/bookings.entity';
import { TicketTypeEntity } from './entities/ticketTypes.entity';
import { UserEntity } from './entities/users.entity';
import { PaymentService } from './payment.service';

type NormalizedCustomer = {
  name: string;
  email: string;
  sessionId: string;
};

type NormalizedBookingRequest = {
  eventId: string;
  ticketTypeId: string;
  quantity: number;
  idempotencyKey: string;
  customer: NormalizedCustomer;
};

export type BookingResponse = {
  id: string;
  eventId: string;
  eventName: string | null;
  ticketTypeId: string;
  ticketTypeName: string;
  quantity: number;
  unitPriceMinor: number;
  status: string;
  idempotencyKey: string;
  remainingSeats: number;
  replayed: boolean;
  createdAt: string | null;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}

function normalizeCustomer(customer: CreateBookingDto['customer']): NormalizedCustomer {
  const normalized = {
    name: customer.name.trim(),
    email: customer.email.trim(),
    sessionId: customer.sessionId.trim(),
  };

  if (!normalized.name || !normalized.email || !normalized.sessionId) {
    throw new BadRequestException('name, email, and sessionId must not be blank');
  }

  return normalized;
}

function normalizeRequest(dto: CreateBookingDto): NormalizedBookingRequest {
  const eventId = dto.eventId.trim();
  const ticketTypeId = dto.ticketTypeId.trim();
  const idempotencyKey = dto.idempotencyKey.trim();

  if (!eventId || !ticketTypeId || !idempotencyKey) {
    throw new BadRequestException('eventId, ticketTypeId, and idempotencyKey must not be blank');
  }
  if (!Number.isInteger(dto.quantity) || dto.quantity < 1) {
    throw new BadRequestException('quantity must be a positive integer');
  }

  return {
    eventId,
    ticketTypeId,
    quantity: dto.quantity,
    idempotencyKey,
    customer: normalizeCustomer(dto.customer),
  };
}

/**
 * bookings.unit_price is an integer column, so store minor units. This keeps decimal
 * ticket prices from being truncated by the existing schema.
 */
function toMinorUnits(price: string | number): number {
  const value = typeof price === 'number' ? price : Number(price);
  if (!Number.isFinite(value)) {
    throw new Error('The ticket price is not a finite number.');
  }
  return Math.round(value * 100);
}

@Injectable()
export class BookingsService {
  constructor(private readonly dataSource: DataSource,
    private readonly paymentService: PaymentService
  ) { }

  async createBooking(dto: CreateBookingDto): Promise<BookingResponse> {
    const request = normalizeRequest(dto);

    // fast path for retried requests. If the booking already exists, then return it without starting a transaction.
    const existing = await this.findBookingByKey(request.idempotencyKey);
    if (existing) {
      // Prevent the same idempotency key from being reused
      // with a different booking payload.
      this.assertSameBooking(existing, request);
      return this.toResponse(existing, true);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();

    try {
      // #nimesh_here
      // Inventory update and booking creation should be within a same transaction to ensure automocity.
      await queryRunner.startTransaction();
      // Pessimistic Row Locking
      // Lock the ticket type row for select or update to prevent concurrent inventory modificationss.
      // If two user tries to book the same ticket type, the seconf transaction waits until the first one commits or rolls back.
      // this prevent the double booking accorss multiple application instances,
      //  altough it allows booking for different ticket types to procees concurrently.
      const ticketType = await queryRunner.manager.findOne(TicketTypeEntity, {
        where: { id: request.ticketTypeId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!ticketType) {
        throw new NotFoundException('Ticket type not found.');
      }
      if (ticketType.eventId !== request.eventId) {
        throw new BadRequestException(
          'The selected ticket type does not belong to the selected event.',
        );
      }
      // Recheck idempotencyy after acquiring the lock because another
      // request with the same key may have completed while this
      // transaction was waiting.
      //
      // This also prevents a successful booking retry from being
      // incorrectly rejected due to insufficient inventoryy.
      const replayAfterLock = await this.findBookingByKeyWithManager(
        queryRunner.manager,
        request.idempotencyKey,
      );
      if (replayAfterLock) {
        await queryRunner.rollbackTransaction();
        this.assertSameBooking(replayAfterLock, request);
        return this.toResponse(replayAfterLock, true);
      }

      // availability is checked after acquiring the row lock to ensure the decision is based on latest inventory.
      // This prevents concurrent req from booking the same inventory.
      if (ticketType.availableSeats < request.quantity) {
        throw new ConflictException('Not enough seats are available for this ticket type.');
      }
      // payment SImulation: In a real-world scenario, this would be an external API call to a payment gateway.
      const paymentStatus = await this.paymentService.processPayment(toMinorUnits(ticketType.price) * request.quantity, 'credit_card');

      if (!paymentStatus) {
        throw new ConflictException('Payment failed. Please try again.');
      }

      const user = await this.upsertUser(queryRunner.manager, request.customer);

      // Maintain the available seats counter instead of aggregating all confirmed bookings for every req.
      // Inventory update and booking are performed within same transaction to keep record consistent.

      ticketType.availableSeats -= request.quantity;
      await queryRunner.manager.save(ticketType);

      const booking = queryRunner.manager.create(BookingEntity, {
        user,
        ticketType,
        quantity: request.quantity,
        unitPrice: toMinorUnits(ticketType.price),
        status: 'confirmed',
        idempotencyKey: request.idempotencyKey,
      });
      const saved = await queryRunner.manager.save(booking);

      // Commit the transaction to save the changes.
      await queryRunner.commitTransaction();

      return {
        id: saved.id,
        eventId: ticketType.eventId,
        eventName: null,
        ticketTypeId: ticketType.id,
        ticketTypeName: ticketType.name,
        quantity: saved.quantity,
        unitPriceMinor: saved.unitPrice,
        status: saved.status,
        idempotencyKey: saved.idempotencyKey,
        remainingSeats: ticketType.availableSeats,
        replayed: false,
        createdAt: saved.createdAt ? new Date(saved.createdAt).toISOString() : null,
      };
    } catch (error) {
      // Rollback uncommited chanegs if anything fails., preventing partial bookiing and inventory updates.
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }

      // it handles the case where the initial idempotency check is bypassed due to concurrent req,
      // but the final DB unique contraints act as a final safe guard sagainst duplicate booking records.
      if (isUniqueViolation(error)) {
        const replay = await this.findBookingByKeyWithManager(queryRunner.manager, request.idempotencyKey);
        if (replay) {
          this.assertSameBooking(replay, request);
          return this.toResponse(replay, true);
        }
        throw new ConflictException('This email is already linked to another browser session.');
      }

      throw error;
    } finally {
      // Release the query runner to free up resources and prevent connection leaks.
      await queryRunner.release();
    }
  }

  async getBookingsForSession(sessionId: string): Promise<BookingResponse[]> {
    const normalizedSessionId = sessionId.trim();
    if (!normalizedSessionId) {
      throw new BadRequestException('sessionId must not be blank');
    }

    const bookings = await this.dataSource
      .getRepository(BookingEntity)
      .createQueryBuilder('booking')
      .innerJoin('booking.user', 'user')
      .leftJoinAndSelect('booking.ticketType', 'ticketType')
      .leftJoinAndSelect('ticketType.event', 'event')
      .where('user.sessionId = :sessionId', { sessionId: normalizedSessionId })
      .orderBy('booking.createdAt', 'DESC')
      .take(20)
      .getMany();

    return bookings.map((booking) => this.toResponse(booking, false));
  }

  private findBookingByKey(idempotencyKey: string): Promise<BookingEntity | null> {
    return this.findBookingByKeyWithManager(this.dataSource.manager, idempotencyKey);
  }

  private findBookingByKeyWithManager(
    manager: EntityManager,
    idempotencyKey: string,
  ): Promise<BookingEntity | null> {
    return manager.findOne(BookingEntity, {
      where: { idempotencyKey },
      relations: { user: true, ticketType: { event: true } },
    });
  }

  private assertSameBooking(existing: BookingEntity, request: NormalizedBookingRequest): void {
    const same =
      existing.user?.sessionId === request.customer.sessionId &&
      existing.ticketType?.id === request.ticketTypeId &&
      existing.ticketType?.eventId === request.eventId &&
      existing.quantity === request.quantity;

    if (!same) {
      throw new ConflictException(
        'The idempotency key was already used with a different booking payload.',
      );
    }
  }

  private toResponse(booking: BookingEntity, replayed: boolean): BookingResponse {
    const ticketType = booking.ticketType;
    if (!ticketType) {
      throw new Error('The booking ticket type relation was not loaded.');
    }

    return {
      id: booking.id,
      eventId: ticketType.eventId,
      eventName: ticketType.event?.name ?? null,
      ticketTypeId: ticketType.id,
      ticketTypeName: ticketType.name,
      quantity: booking.quantity,
      unitPriceMinor: booking.unitPrice,
      status: booking.status,
      idempotencyKey: booking.idempotencyKey,
      remainingSeats: ticketType.availableSeats,
      replayed,
      createdAt: booking.createdAt ? new Date(booking.createdAt).toISOString() : null,
    };
  }

  private async upsertUser(
    manager: EntityManager,
    customer: NormalizedCustomer,
  ): Promise<UserEntity> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(UserEntity)
      .values({
        name: customer.name,
        email: customer.email,
        sessionId: customer.sessionId,
        updatedAt: new Date(),
      })
      .orUpdate(['name', 'email', 'updatedAt'], ['session_id'])
      .execute();

    const user = await manager.findOne(UserEntity, {
      where: { sessionId: customer.sessionId },
    });
    if (!user) {
      throw new Error('The browser-session user was not persisted.');
    }

    return user;
  }
}
