import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common'
import type { Request } from 'express'
import { CreateTodoDto } from './dto/create-todo.dto.js'
import { UpdateTodoDto } from './dto/update-todo.dto.js'
import { CalendarService } from './calendar.service.js'

@Controller('todos')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  list(@Req() request: Request) {
    return this.calendar.list(request)
  }

  @Post()
  create(@Req() request: Request, @Body() body: CreateTodoDto) {
    return this.calendar.create(request, body)
  }

  @Patch(':id')
  update(@Req() request: Request, @Param('id') id: string, @Body() body: UpdateTodoDto) {
    return this.calendar.update(request, id, body)
  }

  @Delete(':id')
  remove(@Req() request: Request, @Param('id') id: string) {
    return this.calendar.remove(request, id)
  }
}
