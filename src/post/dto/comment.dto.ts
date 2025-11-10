import { IsNotEmpty, IsNumber, IsOptional, IsString } from "class-validator";

export class CommentDto {
    @IsNotEmpty()
    @IsString()
    content!: string

    @IsOptional()
    @IsNumber()
    parent_id?: number
}