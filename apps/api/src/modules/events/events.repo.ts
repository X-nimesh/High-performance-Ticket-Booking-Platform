import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEntity } from './entity/events.entity';

@Injectable()
export class EventRepository {
  constructor(
    @InjectRepository(EventEntity)
    private readonly eventsRepository: Repository<EventEntity>,
  ) {}

  getAllEvents(): Promise<EventEntity[]> {
    // #nimesh_here
    // Event visibility and filtering policy remain human-owned.
    return this.eventsRepository
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.ticketTypes', 'ticketType')
      .orderBy('event.startsAt', 'ASC')
      .addOrderBy('ticketType.price', 'ASC')
      .getMany();
  }
}
