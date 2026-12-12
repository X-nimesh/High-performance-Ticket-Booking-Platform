import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { UpsertUserSessionDto } from './dto/upsert-user-session.dto';
import { UsersService, type UserSessionResponse } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post('session')
  @HttpCode(HttpStatus.OK)
  upsertSession(@Body() dto: UpsertUserSessionDto): Promise<UserSessionResponse> {
    return this.users.upsertSession(dto);
  }
}
