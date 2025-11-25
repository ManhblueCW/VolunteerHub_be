import { Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { GetUser, Roles } from 'src/common/decorators';
import { User } from '@prisma/client';
import { AccessTokenGuard } from 'src/common/guards';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { UserService } from './user.service';
import { ApiBearerAuth } from '@nestjs/swagger';

@UseGuards(AccessTokenGuard, RolesGuard)
@ApiBearerAuth()
@Controller('users')
export class UserController {
  constructor (private readonly userService: UserService) {}

  @Get('me')
  me (@GetUser() user: User) {
    return user;
  }

  @Get(':id')
  @Roles('ADMIN')
  getProfile (@Param('id') id: number) {
    return this.userService.getProfile(id);
  }

  @Get(':id/public')
  getName (@Param('id') id: number) {
    return this.userService.getName(id);
  }

  @Put(':id/status')
  @Roles('ADMIN')
  changeUserStatus (@Param('id') id: number) {
    return this.userService.status(id);
  }
}
