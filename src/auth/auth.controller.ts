import { Body, Controller, Req, Post, Res, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  SignupDto,
  SigninDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto';
import { Request, Response } from 'express';

@Controller('auth')
export class AuthController {
  constructor (private readonly authService: AuthService) {}

  @Post('signup')
  async signup (@Body() body: SignupDto) {
    return await this.authService.signup(body);
  }

  @Post('signin')
  async signin (
    @Body() body: SigninDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    // lemme touch grass a little bit
    return await this.authService.signin(body, res);
  }

  @Post('signout')
  async signout (
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return await this.authService.signout(req, res);
  }

  @Post('refresh')
  async refresh (@Req() req: Request) {
    return await this.authService.refresh(req);
  }

  @Post('forgot-password')
  async forgotPassword (@Body() body: ForgotPasswordDto) {
    return await this.authService.forgotPassword(body.email);
  }

  @Post('reset-password')
  async resetPassword (@Body() body: ResetPasswordDto) {
    return await this.authService.resetPassword(body);
  }
}
