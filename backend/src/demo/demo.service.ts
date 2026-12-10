import { BadGatewayException, Injectable } from '@nestjs/common'
import { CreateDemoTodoDto } from './dto/create-demo-todo.dto.js'
import { UpdateDemoTodoDto } from './dto/update-demo-todo.dto.js'

const note = 'JSONPlaceholder is a practice API: write requests return sample responses but are not saved.'

@Injectable()
export class DemoService {
  private readonly baseUrl = (process.env.DEMO_API_BASE_URL ?? 'https://jsonplaceholder.typicode.com').replace(/\/$/, '')

  list(userId?: number) {
    return this.forward<unknown[]>('GET', `/todos${userId !== undefined ? `?userId=${userId}` : ''}`)
  }

  get(id: number) {
    return this.forward('GET', `/todos/${id}`)
  }

  create(body: CreateDemoTodoDto) {
    return this.forward('POST', '/todos', { ...body, userId: body.userId ?? 1, completed: body.completed ?? false })
  }

  replace(id: number, body: CreateDemoTodoDto) {
    return this.forward('PUT', `/todos/${id}`, { ...body, id, userId: body.userId ?? 1, completed: body.completed ?? false })
  }

  update(id: number, body: UpdateDemoTodoDto) {
    return this.forward('PATCH', `/todos/${id}`, body)
  }

  remove(id: number) {
    return this.forward('DELETE', `/todos/${id}`)
  }

  private async forward<T>(method: string, path: string, body?: object) {
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(8000),
      })
      const data = response.status === 204 ? null : await response.json().catch(() => null)
      if (!response.ok) throw new Error(`Remote API returned ${response.status}.`)
      return { data, note }
    } catch (error) {
      if (error instanceof BadGatewayException) throw error
      throw new BadGatewayException('The public todo API is unavailable. Try again in a moment.')
    }
  }
}
