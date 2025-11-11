import {
    ApiBearerAuth, ApiForbiddenResponse,
    ApiNotFoundResponse,
    ApiParam,
    ApiResponse,
    ApiTags,
    ApiUnauthorizedResponse
} from "@nestjs/swagger";
import {Controller, Param, ParseIntPipe, Post, UseGuards} from "@nestjs/common";
import {RolesGuard} from "../common/guards/roles.guard";
import {AccessTokenGuard} from "../common/guards";
import {NotificationService} from "./notification.service";
import {Notification} from "@prisma/client";

@ApiTags('notification')
@Controller('notification')
@UseGuards(AccessTokenGuard, RolesGuard)
@ApiBearerAuth()
export class NotificationController {
    constructor(private readonly notificationService: NotificationService) {}

    @Post(':registrationId/accept')
    @ApiParam({ name: 'registrationId', required: true, description: 'Registration id' })
    @ApiResponse({ status: 200, description: 'Notification sent', type: Object })
    @ApiNotFoundResponse({ description: 'Event or registration not found' })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    async acceptRegistrationNotification(@Param('registrationId', ParseIntPipe) registrationId: number): Promise<Notification> {
        return this.notificationService.acceptRegistrationNotification(registrationId);
    }

    @Post(':registrationId/reject')
    @ApiParam({ name: 'registrationId', required: true, description: 'Registration id' })
    @ApiResponse({ status: 200, description: 'Notification sent', type: Object })
    @ApiNotFoundResponse({ description: 'Event or registration not found' })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    async rejectRegistrationNotification(@Param('registrationId', ParseIntPipe) registrationId: number): Promise<Notification> {
        return this.notificationService.rejectRegistrationNotification(registrationId);
    }

    @Post(':registrationId/completed')
    @ApiParam({ name: 'registrationId', required: true, description: 'Registration id' })
    @ApiResponse({ status: 200, description: 'Notification sent', type: Object })
    @ApiNotFoundResponse({ description: 'Event or registration not found' })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    async completeRegistrationNotification(@Param('registrationId', ParseIntPipe) registrationId: number): Promise<Notification> {
        return this.notificationService.completeRegistrationNotification(registrationId);
    }
}