import { IsInt, IsNotEmpty, IsString, MaxLength, Min } from 'class-validator';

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
}
