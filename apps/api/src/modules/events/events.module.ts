import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEntity } from './entity/events.entity';
import { TicketTypeEntity } from './entity/ticketTypes.entity';
import { EventsController } from './events.controller';
import { EventRepository } from './events.repo';
import { EventsService } from './events.service';

@Module({
  imports: [TypeOrmModule.forFeature([EventEntity, TicketTypeEntity])],
  controllers: [EventsController],
  providers: [EventsService, EventRepository],
  exports: [EventsService],
})
export class EventsModule {}
