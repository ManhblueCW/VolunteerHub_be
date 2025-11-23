import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import {ApiProperty, ApiPropertyOptional} from "@nestjs/swagger";

export class SigninDto {
    @ApiProperty({ example: 'manager@example.com' })
    @IsEmail()
    @IsNotEmpty()
    email!: string;

    @ApiProperty({ example: '123456' })
    @IsString()
    @IsNotEmpty()
    password!: string;
}