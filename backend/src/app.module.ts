import { Module } from '@nestjs/common'
import { AuthModule } from './auth/auth.module.js'
import { CalendarModule } from './calendar/calendar.module.js'
import { DemoModule } from './demo/demo.module.js'

@Module({ imports: [AuthModule, CalendarModule, DemoModule] })
export class AppModule {}
