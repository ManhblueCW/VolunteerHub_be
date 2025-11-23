import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ForbiddenException,
    ConflictException
} from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import {EventRegistration, EventStatus, RegistrationStatus} from '@prisma/client';

@Injectable()
export class EventRegistrationService {
    constructor(private readonly prisma: PrismaService) {}

    async findById(id: number) {
        return this.prisma.eventRegistration.findUnique({
            where: { id },
            include: { event: true, user: true },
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
                    status: RegistrationStatus.PENDING,
                    registered_at: null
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

        await this.prisma.eventRegistration.delete({
            where: { id: reg.id },
        });

        return { ok: true, message: 'Đã hủy đăng ký sự kiện thành công' };
    }

    async acceptRegistration(registrationId: number, requester: { id: number; role: string }) {
        const reg = await this.findById(registrationId);
        if (!reg) throw new NotFoundException('Registration not found');

        if (reg.status !== RegistrationStatus.PENDING) {
            throw new BadRequestException('Only registrations with status PENDING can be accepted');
        }

        // ensure there is the event to be registered
        const event = reg.event;
        if (!event) throw new NotFoundException('Associated event not found');

        // ensure only event creator can register
        const isOwner = event.created_by === requester.id;
        if (!isOwner) {
            throw new ForbiddenException('Only the event creator can accept registrations');
        }

        const updated = await this.prisma.eventRegistration.update({
            where: { id: registrationId },
            data: {
                status: RegistrationStatus.REGISTERED,
                registered_at: new Date(),
            },
        });

        // Optionally: create a Notification row / send push/email here.
        // await this.prisma.notifications.create({ data: {...} })

        return updated;
    }


    async rejectRegistration(registrationId: number, requester: { id: number; role: string }) {
        const reg = await this.findById(registrationId);
        if (!reg) throw new NotFoundException('Registration not found');

        if (reg.status !== RegistrationStatus.PENDING) {
            throw new BadRequestException('Only registrations with status PENDING can be rejected');
        }

        // ensure there is the event to be rejected
        const event = reg.event;
        if (!event) throw new NotFoundException('Associated event not found');

        // ensure only event creator can reject
        const isOwner = event.created_by === requester.id;
        if (!isOwner) {
            throw new ForbiddenException('Only the event creator can reject registrations');
        }

        const updated = await this.prisma.eventRegistration.update({
            where: { id: registrationId },
            data: {
                status: RegistrationStatus.REJECTED,
                canceled_at: new Date(),
            },
        });

        // Optionally: create Notification / send push/email here.

        return updated;
    }

    // Utility function to help ensure only event creator can access some APIs
    private async ensureOwner(eventId: number, requester: { id: number; role: string }) {
        const event = await this.prisma.event.findUnique({
            where: {
                id: eventId,
                status: EventStatus.APPROVED || EventStatus.COMPLETED,
            }
        });
        if (!event) throw new NotFoundException('Event not found or has not been approved');

        const isOwner = event.created_by === requester.id;
        if (!isOwner) {
            throw new ForbiddenException('Only event creator can access this utility');
        }
        return event;
    }

    async setRegistrationsCompleted(
        registrationId: number,
        requester: { id: number; role: string },
    ): Promise<EventRegistration> {
        // 1) ensure registration exists and only update if status is REGISTERED
        const registration = await this.prisma.eventRegistration.findUnique({ where: { id: registrationId }});
        if (!registration) throw new NotFoundException('Registration not found');
        if (registration.status !== RegistrationStatus.REGISTERED) {
            throw new ForbiddenException('Only registrations with status REGISTERED can be set completion status');
        }

        // 2) ensure event exists and status is APPROVED or COMPLETED
        await this.ensureOwner(registration.event_id, requester);

        // 3) perform updates
        const update = await this.prisma.eventRegistration.update({
            where: { id: registration.id },
            data: { completed: !registration.completed },
        });

        return update;
    }

    async getRegisteredParticipants(eventId: number, requester: { id: number; role: string }): Promise<EventRegistration[]> {
        await this.ensureOwner(eventId, requester);

        const registrations = await this.prisma.eventRegistration.findMany({
            where: {
                event_id: eventId,
                status: RegistrationStatus.REGISTERED,
            },
            include: {
                user: {
                    select: { id: true, email: true, name: true },
                },
            },
            orderBy: { registered_at: 'desc' },
        });
        return registrations;
    }

    async getPendingParticipants(eventId: number, requester: { id: number; role: string }): Promise<EventRegistration[]> {
        await this.ensureOwner(eventId, requester);

        const registrations = await this.prisma.eventRegistration.findMany({
            where: {
                event_id: eventId,
                status: RegistrationStatus.PENDING,
            },
            include: {
                user: {
                    select: { id: true, email: true, name: true },
                },
            },
            orderBy: { registered_at: 'desc' },
        });
        return registrations;
    }
}
