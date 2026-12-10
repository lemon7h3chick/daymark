import { IsDateString, IsOptional, IsString, Length, MaxLength } from 'class-validator'

export class CreateTodoDto {
  @IsString()
  @Length(1, 120)
  title!: string

  @IsDateString()
  dueAt!: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string
}
