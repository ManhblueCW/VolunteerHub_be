import {
    Get, 
    Controller,
    Post,
    Body,
    UseGuards,
    Request,
    Put,
    Param,
    ParseIntPipe,
    Delete,
    HttpCode,
    HttpStatus,
    Req,
} from '@nestjs/common';
import { EventService } from './event.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { AccessTokenGuard } from '../common/guards';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators';
import { ApiTags, ApiBearerAuth, ApiResponse, ApiParam, ApiUnauthorizedResponse, ApiForbiddenResponse, ApiOkResponse } from '@nestjs/swagger';
import { Event as EventModel, Role } from '@prisma/client';


@UseGuards(AccessTokenGuard, RolesGuard)
@ApiTags('event')
@Controller('event')
export class EventController {
    constructor(private readonly eventsService: EventService) { }

    @Get()
    @ApiBearerAuth()
    @ApiOkResponse({ description: 'Get all events' })
    async getAllEvents() {
        return this.eventsService.getAllEvents();
    }

    @Get('registered/me')
    @ApiBearerAuth()
    @ApiResponse({ status: 200, description: 'Get events registered by the requestor' })
    async getRegisteredEventsByMe(@Request() req: any) {
        const userId = req.user.id;
        return this.eventsService.getEventsRegisteredByMe(userId);
    }

    @Get('approved')
    @ApiBearerAuth()
    @ApiOkResponse({ description: 'Get approved events' })
    async getApprovedEvents() {
        return this.eventsService.getApprovedEvents();
    }

    @Get('by_creator')
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiResponse({ status: 200, description: 'Get all events created by this event manager' })
    async getCreatorEvents(@Request() req: any) {
        const user = req.user;
        return this.eventsService.getCreatorEvents(user.id);
    }

    @Get(':id')
    @ApiBearerAuth()
    @ApiOkResponse({ description: 'Event with id found' })
    async getEventById(@Param('id') id: number) {
        return this.eventsService.findById(id);
    }

    @Post()
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiResponse({ status: 201, description: 'Event created', type: Object })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Insufficient permissions' })
    async create(@Body() dto: CreateEventDto, @Request() req: any): Promise<EventModel> {
        const user = req.user;
        return this.eventsService.create(dto, user.id);
    }

    @Put(':id')
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiParam({ name: 'id', required: true, description: 'Event id' })
    @ApiResponse({ status: 200, description: 'Event updated', type: Object })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Insufficient permissions or not owner' })
    async update(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateEventDto,
        @Request() req: any,
    ): Promise<EventModel> {
        const user = req.user;
        return this.eventsService.update(id, dto, { id: user.id, role: user.role });
    }

    @Delete(':id')
    @Roles('EVENT_MANAGER', 'ADMIN')
    @ApiBearerAuth()
    @ApiParam({ name: 'id', required: true, description: 'Event id' })
    @ApiResponse({ status: 204, description: 'Event deleted' })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Insufficient permissions or not owner' })
    @HttpCode(HttpStatus.NO_CONTENT)
    async remove(@Param('id', ParseIntPipe) id: number, @Request() req: any): Promise<void> {
        const user = req.user;
        await this.eventsService.remove(id, { id: user.id, role: user.role });
    }

    @Put(':id/approve')
    @Roles('ADMIN')
    @ApiBearerAuth()
    @ApiParam({ name: 'id', required: true, description: 'Event id' })
    @ApiResponse({ status: 200, description: 'Event updated', type: Object })
    @ApiUnauthorizedResponse({ description: 'Unauthorized' })
    @ApiForbiddenResponse({ description: 'Insufficient permissions or not owner' })
    async approve(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
        await this.eventsService.approve(id, req.user);
    }

    @Put(':id/reject')
    @Roles('ADMIN')
    @ApiBearerAuth()
    @ApiParam({ name: 'id', required: true, description: 'Event id' })
    @ApiOkResponse({ description: 'Event rejected', type: Object })
    async setRejected(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
        await this.eventsService.setRejected(id, req.user);
    }

    @Put(':id/completed')
    @Roles('EVENT_MANAGER')
    @ApiBearerAuth()
    @ApiParam({ name: 'id', required: true, description: 'Event id' })
    @ApiOkResponse({ description: 'Event is set to completed', type: Object })
    async setCompleted(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
        await this.eventsService.setCompleted(id, { id: req.user.id, role: req.user.role });
    }
}
