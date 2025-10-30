import { Controller, Get, UseGuards } from '@nestjs/common';
import { GetUser } from 'src/common/decorators';
import { User } from '@prisma/client';
import { AccessTokenGuard } from 'src/common/guards';

@Controller('users')
export class UserController {
    @UseGuards(AccessTokenGuard)
    @Get('me')
    me(@GetUser() user: User) {
        return user;
    };
    eventManagerRoute() {

    };
    adminRoute() {

    }
}
