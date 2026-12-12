import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from '../bookings/entities/users.entity';
import type { UpsertUserSessionDto } from './dto/upsert-user-session.dto';

export type UserSessionResponse = {
  id: string;
  name: string;
  email: string;
  sessionId: string;
  createdAt: Date;
  updatedAt: Date;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  /**
   * Create or refresh the browser-session user.
   *
   * The session ID is the stable key. An email already linked to a different session is a
   * conflict because the schema stores email as globally unique.
   */
  async upsertSession(dto: UpsertUserSessionDto): Promise<UserSessionResponse> {
    const name = dto.name.trim();
    const email = dto.email.trim();
    const sessionId = dto.sessionId.trim();

    if (!name || !email || !sessionId) {
      throw new BadRequestException('name, email, and sessionId must not be blank');
    }

    const existing = await this.users.findOne({ where: { sessionId } });
    const user = existing ?? this.users.create({ name, email, sessionId });
    user.name = name;
    user.email = email;
    user.updatedAt = new Date();

    try {
      await this.users.save(user);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This email is already linked to another browser session.');
      }
      throw error;
    }

    const persisted = await this.users.findOne({ where: { sessionId } });
    if (!persisted) {
      throw new Error('The session user was not persisted.');
    }

    return {
      id: persisted.id,
      name: persisted.name,
      email: persisted.email,
      sessionId: persisted.sessionId,
      createdAt: persisted.createdAt,
      updatedAt: persisted.updatedAt,
    };
  }
}
