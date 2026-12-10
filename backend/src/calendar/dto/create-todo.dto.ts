import { IsDateString, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator'

export class CreateTodoDto {
  @IsString()
  @Length(1, 120)
  @Matches(/\S/, { message: 'title must contain a non-whitespace character.' })
  title!: string

  @IsDateString()
  dueAt!: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string
}
