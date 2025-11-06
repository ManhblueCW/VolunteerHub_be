import { Controller, Get, Query, Res, UseGuards } from "@nestjs/common";
import { Roles } from "src/common/decorators";
import { AccessTokenGuard } from "src/common/guards";
import { RolesGuard } from "src/common/guards/roles.guard";
import { Response } from 'express';
import { ExportService } from "./export.service";
import {ApiBearerAuth} from "@nestjs/swagger";

@Controller('export')
@UseGuards(AccessTokenGuard, RolesGuard)
@ApiBearerAuth()
@Roles('ADMIN')
export class ExportController {
    constructor(private readonly exportService: ExportService) { }

    @Get('events')
    async exportEvents(@Query('format') format: 'csv' | 'json' = 'json', @Res() res: Response) {
        const data = await this.exportService.exportEvents(format);

        if (format === 'csv') {
            res.header('Content-Type', 'text/csv');
            res.attachment('events.csv');
            return res.send(data);
        }

        res.json(data);
    }

    @Get('volunteers')
    async exportVolunteers(@Query('format') format: 'csv' | 'json' = 'json', @Res() res: Response) {
        const data = await this.exportService.exportVolunteers(format);

        if (format === 'csv') {
            res.header('Content-Type', 'text/csv');
            res.attachment('volunteers.csv');
            return res.send(data);
        }

        res.json(data);
    }
}