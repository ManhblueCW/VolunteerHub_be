import { Module } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { EventRegistrationService } from "./event-registration.service";
import { EventRegistrationController } from "./event-registration.controller";

@Module({
    controllers: [EventRegistrationController],
    providers: [EventRegistrationService],
    exports: [EventRegistrationService],
})
export class EventRegistrationModule {}
