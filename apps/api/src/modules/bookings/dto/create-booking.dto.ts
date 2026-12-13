import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * Transport identity captured before the booking step.
 *
 * This is not authentication. The booking service upserts a user by session ID inside the
 * booking transaction; production identity policy remains human-owned.
 */
export class BookingCustomerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  sessionId!: string;
}

/**
 * Transport contract only.
 *
 * Sold-out rules, idempotency scope, and other business constraints live in the booking
 * service. Production policy limits remain human-owned; do not add them here without an
 * explicit product decision.
 */
export class CreateBookingDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  eventId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  ticketTypeId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  idempotencyKey!: string;

  @ValidateNested()
  @Type(() => BookingCustomerDto)
  customer!: BookingCustomerDto;
}
