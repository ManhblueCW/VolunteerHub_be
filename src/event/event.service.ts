// src/events/events.service.ts
import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException, } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventStatus, User, RegistrationStatus } from '@prisma/client';

@Injectable()
export class EventService {
    constructor(private prisma: PrismaService) { }

    // Get all events regardless of status or creator
    async getAllEvents() {
        return this.prisma.event.findMany({
            orderBy: { created_at: 'desc' },
            include: {
                _count: {
                    select: {
                        registrations: {
                            where: { status: RegistrationStatus.REGISTERED },
                        },
                    },
                },
            },
        });
    }

    // Get all events registered by the requester
    async getEventsRegisteredByMe(userId: number) {
        return this.prisma.event.findMany({
            where: {
                registrations: {
                    some: {
                        user_id: userId,
                        status: RegistrationStatus.REGISTERED,
                    },
                },
            },
            orderBy: {created_at: 'desc'},
            include: {
                registrations: {
                    where: {
                        user_id: userId,
                        status: RegistrationStatus.REGISTERED,
                    },
                    select: {id: true, user_id: true, event_id: true, status: true, completed: true, registered_at: true, canceled_at: true},
                },
                _count: {
                    select: {
                        registrations: {
                            where: { status: RegistrationStatus.REGISTERED },
                        },
                    },
                },
            },
        });
    }

    // Get all events have been approved
    async getApprovedEvents() {
        return this.prisma.event.findMany({
            where: { status: { in: [EventStatus.APPROVED, EventStatus.COMPLETED] } },
            orderBy: {created_at: 'desc'},
            include: {
                _count: {
                    select: {
                        registrations: {
                            where: { status: RegistrationStatus.REGISTERED },
                        },
                    },
                },
            },
        });
    }

    // Get all events belong to the creator
    async getCreatorEvents(id: number) {
        return this.prisma.event.findMany({
            where: {created_by: id},
            orderBy: {created_at: 'desc'},
        })
    }

    async findById(id: number) {
        return this.prisma.event.findUnique({
            where: { id },
            include: {
                _count: {
                    select: {
                        registrations: {
                            where: { status: RegistrationStatus.REGISTERED },
                        },
                    },
                },
            },
        });
    }

    async create(createDto: CreateEventDto, creatorId: number) {
        // ensure start < end validation
        const start = new Date(createDto.start_date);
        const end = new Date(createDto.end_date);
        if (start >= end) {
            throw new Error('start_date must be before end_date');
        }

        const data = {
            title: createDto.title,
            description: createDto.description ?? null,
            category: createDto.category ?? null,
            location: createDto.location,
            start_date: start,
            end_date: end,
            max_participants: createDto.max_participants ?? null,
            created_by: creatorId,
            status: EventStatus.PENDING,
        };

        return this.prisma.event.create({ data });
    }


    async update(id: number, updateDto: UpdateEventDto, requester: { id: number; role: string }) {
        const event = await this.findById(id);
        if (!event) throw new NotFoundException('Event not found');

        // only allow the event creator to update
        if (event.created_by !== requester.id) {
            throw new ForbiddenException('You are not allowed to update this event');
        }

        const data: any = {};
        if (updateDto.title !== undefined) data.title = updateDto.title;
        if (updateDto.description !== undefined) data.description = updateDto.description;
        if (updateDto.category !== undefined) data.category = updateDto.category;
        if (updateDto.location !== undefined) data.location = updateDto.location;
        if (updateDto.start_date !== undefined) data.start_date = new Date(updateDto.start_date as any);
        if (updateDto.end_date !== undefined) data.end_date = new Date(updateDto.end_date as any);
        if (updateDto.max_participants !== undefined) data.max_participants = updateDto.max_participants;

        // set status back to PENDING on update (per requirement)
        data.status = EventStatus.PENDING;
        data.updated_at = new Date();

        return this.prisma.event.update({
            where: { id },
            data,
        });
    }

    async remove(id: number, requester: { id: number; role: string }) {
        const event = await this.findById(id);
        if (!event) throw new NotFoundException('Event not found');

        // only allow creator or ADMIN to delete
        if (event.created_by !== requester.id && requester.role !== 'ADMIN') {
            throw new ForbiddenException('You are not allowed to delete this event');
        }

        // hard delete (cascades will handle registrations/posts if DB configured)
        return this.prisma.event.delete({ where: { id } });
    }

    async approve(id: number, user: User) {
        const event = await this.findById(id);
        if (!event) {
            throw new NotFoundException('Event not found.');
        }
        const data: any = {};
        data.status = EventStatus.APPROVED;
        data.approved_by = user.id;
        data.updated_at = new Date();
        return await this.prisma.event.update({ where: { id }, data });
    }

    async setRejected(id: number, user: User) {
        const event = await this.findById(id);
        if (!event) {
            throw new NotFoundException('Event not found.');
        }
        const data: any = {};
        data.status = EventStatus.REJECTED;
        return await this.prisma.event.update({ where: { id }, data });
    }

    async setCompleted(eventId: number, requester: { id: number; role: string }) {
        const event = await this.findById(eventId);
        if (!event) throw new NotFoundException('Event not found');

        // only allow the event creator to set completed
        if (event.created_by !== requester.id) {
            throw new ForbiddenException('You are not allowed to update this event');
        }

        return this.prisma.event.update({
            where: { id: eventId },
            data: { status: EventStatus.COMPLETED },
        });
    }
}
