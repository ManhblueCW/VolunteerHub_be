import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class AccessTokenGuard extends AuthGuard('jwt') implements CanActivate {
  canActivate (context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest (err: any, user: any) {
    if (err || !user)
      throw err || new ForbiddenException('Invalid access token');
    return user;
  }
}
