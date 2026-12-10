import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, Query } from '@nestjs/common'
import { CreateDemoTodoDto } from './dto/create-demo-todo.dto.js'
import { UpdateDemoTodoDto } from './dto/update-demo-todo.dto.js'
import { DemoService } from './demo.service.js'

@Controller('demo/todos')
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  @Get()
  list(@Query('userId', new ParseIntPipe({ optional: true })) userId?: number) {
    return this.demo.list(userId)
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.demo.get(id)
  }

  @Post()
  create(@Body() body: CreateDemoTodoDto) {
    return this.demo.create(body)
  }

  @Put(':id')
  replace(@Param('id', ParseIntPipe) id: number, @Body() body: CreateDemoTodoDto) {
    return this.demo.replace(id, body)
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateDemoTodoDto) {
    return this.demo.update(id, body)
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.demo.remove(id)
  }
}
