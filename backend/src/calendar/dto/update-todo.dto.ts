import { IsBoolean, IsDateString, IsOptional, IsString, Length, MaxLength } from 'class-validator'

export class UpdateTodoDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  title?: string

  @IsOptional()
  @IsDateString()
  dueAt?: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string

  @IsOptional()
  @IsBoolean()
  completed?: boolean
}
