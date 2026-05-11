import { IsString, MaxLength, MinLength } from 'class-validator';

export class SendMessageDto {
  @IsString()
  @MinLength(1, { message: 'A mensagem não pode estar vazia' })
  @MaxLength(4000, { message: 'A mensagem é muito longa (máx 4000 caracteres)' })
  message!: string;
}
