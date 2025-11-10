import {
    Controller,
    Post,
    Param,
    ParseIntPipe,
    UseGuards,
    Request,
    Get,
} from '@nestjs/common';
import { EventRegistrationService } from "./event-registration.service";
import { AccessTokenGuard } from '../common/guards';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators';
import {
    ApiTags,
    ApiBearerAuth,
    ApiParam,
    ApiResponse,
    ApiUnauthorizedResponse,
    ApiForbiddenResponse,
    ApiBadRequestResponse,
    ApiNotFoundResponse,
} from '@nestjs/swagger';
import { EventRegistration } from '@prisma/client';

@ApiTags('registration')
@Controller('event-registration')
@UseGuards(AccessTokenGuard, RolesGuard)
export class EventRegistrationController {
    constructor(private readonly registrationsService: EventRegistrationService) {}

    @Post(':id/accept')
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiParam({ name: 'id', description: 'Registration id', required: true })
    @ApiResponse({ status: 200, description: 'Registration accepted', type: Object })
    @ApiBadRequestResponse({ description: 'Registration not in PENDING status' })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Not allowed to accept' })
    @ApiNotFoundResponse({ description: 'Registration not found' })
    async accept(@Param('id', ParseIntPipe) id: number, @Request() req: any): Promise<EventRegistration> {
        const user = req.user;
        return this.registrationsService.acceptRegistration(id, { id: user.id, role: user.role });
    }

    @Post(':id/reject')
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiParam({ name: 'id', description: 'Registration id', required: true })
    @ApiResponse({ status: 200, description: 'Registration rejected', type: Object })
    @ApiBadRequestResponse({ description: 'Registration not in PENDING status' })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Not allowed to reject' })
    @ApiNotFoundResponse({ description: 'Registration not found' })
    async reject(@Param('id', ParseIntPipe) id: number, @Request() req: any): Promise<EventRegistration> {
        const user = req.user;
        return this.registrationsService.rejectRegistration(id, { id: user.id, role: user.role });
    }

    @Post(':registrationId/update-completed')
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiParam({ name: 'registrationId', required: true, description: 'Registration id' })
    @ApiResponse({ status: 200, description: 'Updated registrations', type: Object })
    @ApiNotFoundResponse({ description: 'Event or registration not found' })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Not allowed' })
    async setRegistrationsCompleted(
        @Param('registrationId', ParseIntPipe) registrationId: number,
        @Request() req: any,
    ): Promise<EventRegistration> {
        const user = req.user; // expects { id, email, role }
        return this.registrationsService.setRegistrationsCompleted(
            registrationId,
            { id: user.id, role: user.role },
        );
    }

    @Get(':eventId/participants-registered')
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiParam({ name: 'eventId', description: 'Event id', required: true })
    @ApiResponse({ status: 200, description: 'List of registered participants', type: [Object] })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Not allowed' })
    @ApiNotFoundResponse({ description: 'Event not found' })
    async getRegisteredParticipants(
        @Param('eventId', ParseIntPipe) eventId: number,
        @Request() req: any,
    ): Promise<EventRegistration[]> {
        const user = req.user; // { id, email, role }
        return this.registrationsService.getRegisteredParticipants(eventId, { id: user.id, role: user.role });
    }

    @Get(':eventId/participants-pending')
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiParam({ name: 'eventId', description: 'Event id', required: true })
    @ApiResponse({ status: 200, description: 'List of pending participants', type: [Object] })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Not allowed' })
    @ApiNotFoundResponse({ description: 'Event not found' })
    async getPendingParticipants(
        @Param('eventId', ParseIntPipe) eventId: number,
        @Request() req: any,
    ): Promise<EventRegistration[]> {
        const user = req.user;
        return this.registrationsService.getPendingParticipants(eventId, { id: user.id, role: user.role });
    }
}
