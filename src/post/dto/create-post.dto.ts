import { PostMediaType } from "@prisma/client";
import { Type } from "class-transformer";
import { IsArray, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator"


class MediaDto {
    @IsNotEmpty()
    @IsString()
    file_url!: string;

    @IsOptional()
    @IsEnum(PostMediaType)
    file_type?: PostMediaType;
}

export class CreatePost {
    @IsNotEmpty()
    @IsNumber()
    event_id!: number

    @IsNotEmpty()
    @IsString()
    content!: string

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => MediaDto)
    media?: MediaDto[]
}