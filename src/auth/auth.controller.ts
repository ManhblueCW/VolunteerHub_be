import { Body, Controller, Req, Post, Res, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SignupDto, SigninDto, ForgotPasswordDto, ResetPasswordDto } from './dto';
import { Request, Response } from 'express';
import { AccessTokenGuard, RefreshTokenGuard } from 'src/common/guards';
import { GetUser } from 'src/common/decorators';

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @Post('signup')
    signup(@Body() body: SignupDto) {
        return this.authService.signup(body);
    }

    @Post('signin')
    signin(@Body() body: SigninDto, @Res({ passthrough: true }) res: Response) { // lemme touch grass a little bit
        return this.authService.signin(body, res);
    }

    @Post('signout')
    @UseGuards(AccessTokenGuard)
    signout(@GetUser('id') userId: number, @Res({ passthrough: true }) res: Response) {
        return this.authService.signout(userId, res);
    }

    @Post('refresh')
    @UseGuards(RefreshTokenGuard)
    refresh(@Req() req: Request) {
        return this.authService.refresh(req);
    }

    @Post('forgot-password')
    forgotPassword(@Body() body: ForgotPasswordDto) {
        return this.authService.forgotPassword(body.email);
    }

    @Post('reset-password')
    resetPassword(@Body() body: ResetPasswordDto) {
        return this.authService.resetPassword(body);
    }
}
