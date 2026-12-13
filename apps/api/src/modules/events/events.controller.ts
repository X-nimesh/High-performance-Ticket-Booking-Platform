import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { EventEntity } from './entity/events.entity';
import { EventsService } from './events.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'List events with their ticket types' })
  @ApiOkResponse({
    description: 'Events ordered by start time, each with its ticket types.',
  })
  getAllEvents(): Promise<EventEntity[]> {
    return this.eventsService.getAllEvents();
  }
}
