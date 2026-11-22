import { PasswordHasher } from '@nestjs/authentication';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto.js';
import { db } from '../prisma/db.js';
import { UserReponseDto } from './dto/get-user.dto.js';

@Injectable()
export class UserService {
  constructor(private readonly passwordHasher: PasswordHasher) {}

  async hashPassword(password: string) {
    return this.passwordHasher.hash(password);
  }

  async checkPassword(password: string, storedHash: string | undefined) {
    return this.passwordHasher.verify(password, storedHash);
  }

  async createUser(user: CreateUserDto) {
    try {
      const passwordHash = await this.hashPassword(user.password);
      const createdUser = await db.orm.public.Users.create({
        username: user.username,
        passwordHash,
      });

      return {
        id: createdUser.id,
        username: createdUser.username,
      };
    } catch (error: unknown) {
      if ((error as { sqlState?: string }).sqlState === '23505') {
        throw new ConflictException('Username already exists');
      }

      throw error;
    }
  }

  async GetUserByUserName(username: string): Promise<UserReponseDto> {
    const user = await db.orm.public.Users.select('id', 'username')
      .where({ username })
      .first();

    if (!user) {
      throw new NotFoundException('User no found');
    }

    return user;
  }
}
