import { Injectable } from "@nestjs/common";
import { PrismaService } from "@prisma/prisma.service";
import { Parser } from 'json2csv'

@Injectable()
export class ExportService {
    constructor(private readonly prisma: PrismaService) { }

    async exportEvents(format: 'csv' | 'json') {
        const events = await this.prisma.event.findMany({
            select: {
                id: true,
                title: true,
                description: true,
                created_by: true,
                approved_by: true,
                created_at: true,
            },
        });

        if (format === 'json') {
            return events;
        }

        const parser = new Parser();
        const csv = parser.parse(events);
        return csv;
    }

    async exportVolunteers(format: 'csv' | 'json') {
        const users = await this.prisma.user.findMany({
            where: { role: 'VOLUNTEER' },
            select: {
                id: true,
                name: true,
                email: true,
                status: true,
            },
        });

        if (format === 'json') {
            return users;
        }

        const parser = new Parser();
        const csv = parser.parse(users);
        return csv;
    }
}