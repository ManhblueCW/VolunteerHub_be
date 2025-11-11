import {Injectable, NotFoundException} from "@nestjs/common";
import {PrismaService} from "@prisma/prisma.service";
import {Event, EventRegistration, Notification} from "@prisma/client";
import {NotificationType} from "../../generated/prisma";

@Injectable()
export class NotificationService {
    constructor(private readonly prisma: PrismaService) {}

    private async confirmRegistration(registrationId: number): Promise<[EventRegistration, Event]> {
        const registration = await this.prisma.eventRegistration.findUnique({
            where: { id: registrationId },
        })
        if (!registration) throw new NotFoundException("No registration found.");

        const event = await this.prisma.event.findUnique({
            where: { id: registration.event_id },
        })
        if(!event) throw new NotFoundException("No event found.");

        return [registration, event];
    }

    async acceptRegistrationNotification(registrationId: number): Promise<Notification> {
        const [registration, event] = await this.confirmRegistration(registrationId);

        const notification = await this.prisma.notification.create({
            data: {
                user_id: registration.user_id,
                event_id: registration.event_id,
                message: "Đơn đăng ký sự kiện " + event.title + " của bạn đã được chấp nhận.",
                type: NotificationType.REGISTRATION,
            }
        });
        return notification;
    }

    async rejectRegistrationNotification(registrationId: number): Promise<Notification> {
        const [registration, event] = await this.confirmRegistration(registrationId);

        const notification = await this.prisma.notification.create({
            data: {
                user_id: registration.user_id,
                event_id: registration.event_id,
                message: "Đơn đăng ký sự kiện " + event.title + " của bạn đã bị từ chối.",
                type: NotificationType.REGISTRATION,
            }
        });
        return notification;
    }

    async completeRegistrationNotification(registrationId: number): Promise<Notification> {
        const [registration, event] = await this.confirmRegistration(registrationId);

        const notification = await this.prisma.notification.create({
            data: {
                user_id: registration.user_id,
                event_id: registration.event_id,
                message: "Quản lý đã xác nhận bạn hoàn thành sự kiện " + event.title + ".",
                type: NotificationType.COMPLETION,
            }
        });
        return notification;
    }
}