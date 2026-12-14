import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { EventEntity } from './entities/events.entity';
import { TicketTypeEntity } from './entities/ticketTypes.entity';
import { UserEntity } from './entities/users.entity';
import { BookingEntity } from './entities/bookings.entity';
import { PaymentService } from './paryment.service';

@Module({
  imports: [TypeOrmModule.forFeature([BookingEntity, UserEntity, TicketTypeEntity, EventEntity])],
  controllers: [BookingsController],
  providers: [BookingsService, PaymentService],
})
export class BookingsModule {}
