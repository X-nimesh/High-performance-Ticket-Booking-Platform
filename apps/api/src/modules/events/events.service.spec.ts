import { Test, TestingModule } from '@nestjs/testing';
import { EventRepository } from './events.repo';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let service: EventsService;
  const eventsRepository = {
    getAllEvents: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        { provide: EventRepository, useValue: eventsRepository },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
  });

  it('returns events from the repository', async () => {
    const events = [{ id: 'event-1', name: 'Event 1', ticketTypes: [] }];
    eventsRepository.getAllEvents.mockResolvedValue(events);

    await expect(service.getAllEvents()).resolves.toBe(events);
    expect(eventsRepository.getAllEvents).toHaveBeenCalledTimes(1);
  });
});
