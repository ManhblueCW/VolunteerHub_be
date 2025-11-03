import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { RegistrationStatus } from '@prisma/client';

@Injectable()
export class EventRegistrationService {
    constructor(private readonly prisma: PrismaService) {}

    async findById(id: number) {
        return this.prisma.eventRegistration.findUnique({
            where: { id },
            include: { event: true, user: true },
        });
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
}
