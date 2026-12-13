import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { BookingsService, type BookingResponse } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List bookings for a browser session' })
  @ApiQuery({
    name: 'sessionId',
    required: true,
    description: 'Browser session ID. This is not authentication.',
  })
  getAllBookings(@Query('sessionId') sessionId?: string): Promise<BookingResponse[]> {
    // #nimesh_here
    if (!sessionId?.trim()) {
      throw new BadRequestException('sessionId is required.');
    }
    return this.bookings.getBookingsForSession(sessionId.trim());
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a booking with a PostgreSQL transaction and row lock',
  })
  create(@Body() dto: CreateBookingDto): Promise<BookingResponse> {
    return this.bookings.createBooking(dto);
  }
}
