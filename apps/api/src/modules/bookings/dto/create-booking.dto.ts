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
 * This is not authentication and it is not a persisted user record. The future users
 * module and the booking transaction must decide how to resolve or create the user.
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
 * Quantity limits, sold-out rules, idempotency scope, and all other business
 * constraints belong to the human-owned booking implementation. Do not add policy
 * limits here without an explicit product decision.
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
