import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { google } from 'googleapis'
import type { calendar_v3 } from 'googleapis'
import type { Request } from 'express'
import { AuthService } from '../auth/auth.service.js'
import { CreateTodoDto } from './dto/create-todo.dto.js'
import { UpdateTodoDto } from './dto/update-todo.dto.js'

export type CalendarTodo = {
  id: string
  title: string
  dueAt: string
  description: string
  completed: boolean
}

@Injectable()
export class CalendarService {
  constructor(private readonly auth: AuthService) {}

  async list(request: Request): Promise<CalendarTodo[]> {
    const client = this.auth.getCalendarClient(request)
    try {
      const calendar = google.calendar({ version: 'v3', auth: client })
      const response = await calendar.events.list({
        calendarId: 'primary',
        maxResults: 250,
        orderBy: 'startTime',
        singleEvents: true,
        timeMin: new Date(Date.now() - 1000 * 60 * 60 * 24 * 180).toISOString(),
        timeMax: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString(),
        privateExtendedProperty: ['daymarkTodo=true'],
      })
      return (response.data.items ?? [])
        .filter((event) => event.status !== 'cancelled')
        .map((event) => this.toTodo(event))
    } catch (error) {
      this.rethrowGoogleError(error)
    }
  }

  async create(request: Request, body: CreateTodoDto): Promise<CalendarTodo> {
    const client = this.auth.getCalendarClient(request)
    const dueTime = Date.parse(body.dueAt)
    if (!Number.isFinite(dueTime)) throw new BadRequestException('dueAt must be a valid date and time.')
    try {
      const response = await google.calendar({ version: 'v3', auth: client }).events.insert({
        calendarId: 'primary',
        requestBody: {
          summary: body.title.trim(),
          description: body.description?.trim() ?? '',
          start: { dateTime: new Date(dueTime).toISOString() },
          end: { dateTime: new Date(dueTime + 30 * 60 * 1000).toISOString() },
          extendedProperties: { private: { daymarkTodo: 'true', daymarkCompleted: 'false' } },
        },
      })
      return this.toTodo(response.data)
    } catch (error) {
      this.rethrowGoogleError(error)
    }
  }

  async update(request: Request, id: string, changes: UpdateTodoDto): Promise<CalendarTodo> {
    if (!Object.keys(changes).length) throw new BadRequestException('Provide at least one field to update.')
    const client = this.auth.getCalendarClient(request)
    const calendar = google.calendar({ version: 'v3', auth: client })
    try {
      const current = await calendar.events.get({ calendarId: 'primary', eventId: id })
      const currentEvent = current.data
      this.requireDaymarkTodo(currentEvent)
      const patch: calendar_v3.Schema$Event = {
        extendedProperties: {
          private: {
            ...currentEvent.extendedProperties?.private,
          },
        },
      }

      if (changes.title !== undefined) patch.summary = changes.title.trim()
      if (changes.description !== undefined) patch.description = changes.description.trim()
      if (changes.completed !== undefined) {
        patch.extendedProperties!.private!.daymarkCompleted = String(changes.completed)
      }
      if (changes.dueAt !== undefined) {
        const dueTime = Date.parse(changes.dueAt)
        if (!Number.isFinite(dueTime)) throw new BadRequestException('dueAt must be a valid date and time.')
        patch.start = { dateTime: new Date(dueTime).toISOString() }
        patch.end = { dateTime: new Date(dueTime + 30 * 60 * 1000).toISOString() }
      }

      const response = await calendar.events.patch({ calendarId: 'primary', eventId: id, requestBody: patch })
      return this.toTodo(response.data)
    } catch (error) {
      this.rethrowGoogleError(error)
    }
  }

  async remove(request: Request, id: string) {
    const client = this.auth.getCalendarClient(request)
    try {
      const calendar = google.calendar({ version: 'v3', auth: client })
      const current = await calendar.events.get({ calendarId: 'primary', eventId: id })
      this.requireDaymarkTodo(current.data)
      await calendar.events.delete({ calendarId: 'primary', eventId: id })
      return { deleted: true, id }
    } catch (error) {
      this.rethrowGoogleError(error)
    }
  }

  private toTodo(event: calendar_v3.Schema$Event): CalendarTodo {
    const start = event.start?.dateTime ?? (event.start?.date ? `${event.start.date}T00:00:00.000Z` : undefined)
    if (!event.id || !start) throw new BadGatewayException('Google Calendar returned an event without an ID or start time.')
    return {
      id: event.id,
      title: event.summary || '(untitled event)',
      dueAt: start,
      description: event.description ?? '',
      completed: event.extendedProperties?.private?.daymarkCompleted === 'true',
    }
  }

  private requireDaymarkTodo(event: calendar_v3.Schema$Event) {
    if (event.extendedProperties?.private?.daymarkTodo !== 'true') {
      throw new NotFoundException('That event is not a Daymark task.')
    }
  }

  private rethrowGoogleError(error: unknown): never {
    const status = typeof error === 'object' && error !== null && 'code' in error ? Number(error.code) : undefined
    if (status === 401 || status === 403) {
      throw new UnauthorizedException('Google Calendar access expired or was revoked. Reconnect your account and try again.')
    }
    if (status === 404) throw new NotFoundException('That calendar event could not be found.')
    if (
      error instanceof BadRequestException ||
      error instanceof NotFoundException ||
      error instanceof UnauthorizedException ||
      error instanceof BadGatewayException
    ) throw error
    throw new BadGatewayException('Google Calendar could not complete that request. Please try again.')
  }
}
