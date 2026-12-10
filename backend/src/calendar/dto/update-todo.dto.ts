import { IsBoolean, IsDateString, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator'

export class UpdateTodoDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  @Matches(/\S/, { message: 'title must contain a non-whitespace character.' })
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
