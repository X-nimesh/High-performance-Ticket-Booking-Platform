import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Browser-session identity.
 *
 * This is not authentication. The browser generates the session ID and the server must
 * treat every value as untrusted input.
 */
export class UpsertUserSessionDto {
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
