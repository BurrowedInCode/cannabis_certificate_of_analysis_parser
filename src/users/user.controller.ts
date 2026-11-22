import { Body, Controller, Post } from '@nestjs/common';
import { createUserSchema } from './dto/create-user.dto.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import { UserService } from './user.service.js';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post('create')
  createUser(@Body({ schema: createUserSchema }) input: CreateUserDto) {
    return this.userService.createUser(input);
  }
}
