import {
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
import { ApiTags, ApiBearerAuth, ApiResponse, ApiParam, ApiUnauthorizedResponse, ApiForbiddenResponse } from '@nestjs/swagger';
import { Event as EventModel } from '@prisma/client';

@UseGuards(AccessTokenGuard, RolesGuard)
@ApiTags('event')
@Controller('event')
export class EventController {
    constructor(private readonly eventsService: EventService) { }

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
}
