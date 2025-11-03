import { IsString, IsOptional, IsDateString, IsInt } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEventDto {
    @ApiProperty({ example: 'Ngày hội hiến máu' })
    @IsString()
    title!: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    description?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    category?: string;

    @ApiProperty({ example: 'Quảng trường Thành phố' })
    @IsString()
    location!: string;

    @ApiProperty({ example: '2025-12-01T08:00:00.000Z' })
    @IsDateString()
    start_date!: string;

    @ApiProperty({ example: '2025-12-01T12:00:00.000Z' })
    @IsDateString()
    end_date!: string;

    @ApiPropertyOptional({ example: 100 })
    @IsOptional()
    @IsInt()
    max_participants?: number;
}
