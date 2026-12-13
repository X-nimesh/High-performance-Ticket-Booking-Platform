import { Injectable } from '@nestjs/common';
import type { EventEntity } from './entity/events.entity';
import { EventRepository } from './events.repo';

@Injectable()
export class EventsService {
  constructor(private readonly eventsRepository: EventRepository) {}

  getAllEvents(): Promise<EventEntity[]> {
    // #nimesh_here
    return this.eventsRepository.getAllEvents();
  }
}
