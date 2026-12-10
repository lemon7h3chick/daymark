import { IsBoolean, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator'

export class UpdateDemoTodoDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  title?: string

  @IsOptional()
  @IsBoolean()
  completed?: boolean

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  userId?: number
}
