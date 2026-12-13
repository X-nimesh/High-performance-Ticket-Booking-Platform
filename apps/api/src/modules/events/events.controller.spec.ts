import { Test, TestingModule } from '@nestjs/testing';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

describe('EventsController', () => {
  let controller: EventsController;
  const eventsService = {
    getAllEvents: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EventsController],
      providers: [{ provide: EventsService, useValue: eventsService }],
    }).compile();

    controller = module.get<EventsController>(EventsController);
  });

  it('returns events from the service', async () => {
    const events = [{ id: 'event-1', name: 'Event 1', ticketTypes: [] }];
    eventsService.getAllEvents.mockResolvedValue(events);

    await expect(controller.getAllEvents()).resolves.toBe(events);
    expect(eventsService.getAllEvents).toHaveBeenCalledTimes(1);
  });
});
