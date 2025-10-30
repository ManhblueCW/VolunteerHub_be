import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class RefreshTokenGuard extends AuthGuard('jwt') implements CanActivate {
    canActivate(context: ExecutionContext) {
        return super.canActivate(context);
    }

    handleRequest(err: any, user: any) {
        if (err || !user) throw err || new ForbiddenException('Invalid refresh token');
        if (user.type !== 'refresh') {
            throw new ForbiddenException('Refresh token required');
        }
        return user;
    }
}