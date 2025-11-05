// src/events/events.service.ts
import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException, } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventStatus, User, RegistrationStatus } from '@prisma/client';

@Injectable()
export class EventService {
    constructor(private prisma: PrismaService) { }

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

    async findById(id: number) {
        return this.prisma.event.findUnique({ where: { id } });
    }

    async update(id: number, updateDto: UpdateEventDto, requester: { id: number; role: string }) {
        const event = await this.findById(id);
        if (!event) throw new NotFoundException('Event not found');

        // only allow the event creator or ADMIN to update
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

    async getAllEvents() {
        return this.prisma.event.findMany({
            orderBy: { created_at: 'desc' },
        });
    }

    async getMyParticipationHistory(userId: number) {
        return this.prisma.eventRegistration.findMany({
            where: { user_id: userId },
            include: { event: true },
            orderBy: { created_at: 'desc' },
        });
    }

    async registerEvent(userId: number, eventId: number) {
        const now = new Date();

        return this.prisma.$transaction(async (tx) => {
        const event = await tx.event.findUnique({
            where: { id: eventId },
            select: {
            id: true,
            start_date: true,
            end_date: true,
            max_participants: true,
            status: true,
            created_by: true,
            },
        });
        if (!event) throw new NotFoundException('Không tìm thấy sự kiện');
        if (event.start_date <= now) {
            throw new BadRequestException('Sự kiện đã bắt đầu, không thể đăng ký');
        }

        const existing = await tx.eventRegistration.findFirst({
            where: { user_id: userId, event_id: eventId },
            select: { id: true, status: true, canceled_at: true },
        });

        if (existing) {
            if (existing.status === RegistrationStatus.REGISTERED) {
            throw new ConflictException('Bạn đã đăng ký sự kiện này rồi');
            }
            if (existing.status === RegistrationStatus.PENDING) {
            throw new ConflictException('Bạn đang được chờ duyệt đăng ký sự kiện này');
            }
            if (existing.status === RegistrationStatus.REJECTED) {
            throw new ConflictException('Bạn đã bị từ chối tham gia sự kiện này');
            }
        }

        if (event.max_participants && event.max_participants > 0) {
            const current = await tx.eventRegistration.count({
            where: {
                event_id: eventId,
                status: RegistrationStatus.REGISTERED,
            },
            });
            if (current >= event.max_participants) {
            throw new BadRequestException('Sự kiện đã đạt giới hạn người tham gia');
            }
        }

        const reg = await tx.eventRegistration.create({
            data: {
            user_id: userId,
            event_id: eventId,
            status: RegistrationStatus.REGISTERED, 
            registered_at: now,
            },
        });

        return reg;
        });
    }

    async cancelRegistration(userId: number, eventId: number) {
        const reg = await this.prisma.eventRegistration.findFirst({
        where: { user_id: userId, event_id: eventId },
        select: { id: true, status: true, completed: true },
        });

        if (!reg) throw new NotFoundException('Bạn chưa đăng ký sự kiện này');
        if (reg.completed) {
        throw new BadRequestException('Không thể hủy đăng ký sự kiện đã hoàn thành');
        }

        if (reg.status === RegistrationStatus.REJECTED) {
        return { ok: true, message: 'Bạn đã bị từ chối tham gia sự kiện này, không thể hủy đăng ký' };
        }

        await this.prisma.eventRegistration.update({
        where: { id: reg.id },
        data: {
            status: RegistrationStatus.REJECTED,
            canceled_at: new Date(),
        },
        });

        return { ok: true, message: 'Đã hủy đăng ký sự kiện thành công' };
    }
}
