// src/registrations/registrations.controller.ts
import {
    Controller,
    Post,
    Param,
    ParseIntPipe,
    UseGuards,
    Request,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { EventRegistrationService } from "./event-registration.service";
import { AccessTokenGuard } from '../common/guards';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators';
import {
    ApiTags,
    ApiBearerAuth,
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiUnauthorizedResponse,
    ApiForbiddenResponse,
    ApiBadRequestResponse,
    ApiNotFoundResponse,
} from '@nestjs/swagger';
import { EventRegistration as EventRegistrationModel } from '@prisma/client';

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
    async accept(@Param('id', ParseIntPipe) id: number, @Request() req: any): Promise<EventRegistrationModel> {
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
    async reject(@Param('id', ParseIntPipe) id: number, @Request() req: any): Promise<EventRegistrationModel> {
        const user = req.user;
        return this.registrationsService.rejectRegistration(id, { id: user.id, role: user.role });
    }
}
