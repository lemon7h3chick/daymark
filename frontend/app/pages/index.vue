<script setup lang="ts">
type GoogleUser = { email: string; name: string; picture?: string }
type CalendarTodo = {
  id: string
  title: string
  dueAt: string
  description: string
  completed: boolean
}
type DemoTodo = { id: number; title: string; completed: boolean; userId: number }

const config = useRuntimeConfig()
const apiBase = config.public.apiBase as string
const route = useRoute()

const activeView = ref<'calendar' | 'api'>('calendar')
const connectedUser = ref<GoogleUser | null>(null)
const googleConfigured = ref(false)
const todos = ref<CalendarTodo[]>([])
const demoTodos = ref<DemoTodo[]>([])
const loading = ref(true)
const demoLoading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const noticeMessage = ref('')
const demoMessage = ref('')
const editorOpen = ref(false)
const editingTodo = ref<CalendarTodo | null>(null)
const demoTitle = ref('')
const demoSaving = ref(false)

const editor = reactive({ title: '', dueAt: '', description: '' })
const todayLabel = new Intl.DateTimeFormat('en', {
  weekday: 'long', month: 'long', day: 'numeric',
}).format(new Date())

const openCount = computed(() => todos.value.filter((todo) => !todo.completed).length)
const completedCount = computed(() => todos.value.filter((todo) => todo.completed).length)

function localDateTimeValue(value?: string) {
  const date = value ? new Date(value) : new Date(Date.now() + 60 * 60 * 1000)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

function formatDay(value: string) {
  const date = new Date(value)
  const today = new Date()
  if (date.toDateString() === today.toDateString()) return 'Today'
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(date)
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init.headers },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(body.message || `Request failed (${response.status}).`)
  }
  return body as T
}

async function loadCalendar() {
  loading.value = true
  errorMessage.value = ''
  try {
    const status = await request<{ googleConfigured: boolean; connected: boolean; user: GoogleUser | null }>('/auth/status')
    googleConfigured.value = status.googleConfigured
    connectedUser.value = status.user
    if (status.connected) todos.value = await request<CalendarTodo[]>('/todos')
    else todos.value = []
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not reach the calendar service.'
    if (errorMessage.value.toLowerCase().includes('google calendar access expired')) connectedUser.value = null
  } finally {
    loading.value = false
  }
}

function beginCreate() {
  editingTodo.value = null
  Object.assign(editor, { title: '', dueAt: localDateTimeValue(), description: '' })
  editorOpen.value = true
}

function beginEdit(todo: CalendarTodo) {
  editingTodo.value = todo
  Object.assign(editor, {
    title: todo.title,
    dueAt: localDateTimeValue(todo.dueAt),
    description: todo.description,
  })
  editorOpen.value = true
}

async function saveTodo() {
  if (!editor.title.trim() || !editor.dueAt) return
  saving.value = true
  errorMessage.value = ''
  noticeMessage.value = ''
  try {
    const body = {
      title: editor.title.trim(),
      dueAt: new Date(editor.dueAt).toISOString(),
      description: editor.description.trim(),
    }
    if (editingTodo.value) {
      await request(`/todos/${encodeURIComponent(editingTodo.value.id)}`, {
        method: 'PATCH', body: JSON.stringify(body),
      })
      noticeMessage.value = 'Your task has been updated in Google Calendar.'
    } else {
      await request('/todos', { method: 'POST', body: JSON.stringify(body) })
      noticeMessage.value = 'Your task has been added to Google Calendar.'
    }
    editorOpen.value = false
    await loadCalendar()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not save this task.'
  } finally {
    saving.value = false
  }
}

async function toggleTodo(todo: CalendarTodo) {
  errorMessage.value = ''
  try {
    await request(`/todos/${encodeURIComponent(todo.id)}`, {
      method: 'PATCH', body: JSON.stringify({ completed: !todo.completed }),
    })
    await loadCalendar()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not update this task.'
  }
}

async function deleteTodo(todo: CalendarTodo) {
  if (!window.confirm(`Delete “${todo.title}” from Google Calendar?`)) return
  errorMessage.value = ''
  try {
    await request(`/todos/${encodeURIComponent(todo.id)}`, { method: 'DELETE' })
    noticeMessage.value = 'The calendar event was deleted.'
    await loadCalendar()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not delete this task.'
  }
}

async function disconnectGoogle() {
  try {
    await request('/auth/disconnect', { method: 'POST' })
    connectedUser.value = null
    todos.value = []
    noticeMessage.value = 'Google Calendar was disconnected from this browser session.'
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not disconnect Google Calendar.'
  }
}

async function loadDemoTodos() {
  demoLoading.value = true
  demoMessage.value = ''
  try {
    const result = await request<{ data: DemoTodo[]; note: string }>('/demo/todos?userId=1')
    demoTodos.value = result.data.slice(0, 8)
    demoMessage.value = result.note
  } catch (error) {
    demoMessage.value = error instanceof Error ? error.message : 'The public API could not be reached.'
  } finally {
    demoLoading.value = false
  }
}

async function addDemoTodo() {
  if (!demoTitle.value.trim()) return
  demoSaving.value = true
  try {
    const result = await request<{ data: DemoTodo; note: string }>('/demo/todos', {
      method: 'POST',
      body: JSON.stringify({ title: demoTitle.value.trim(), completed: false, userId: 1 }),
    })
    demoTitle.value = ''
    demoMessage.value = result.note
    await loadDemoTodos()
  } catch (error) {
    demoMessage.value = error instanceof Error ? error.message : 'Could not create the demo item.'
  } finally {
    demoSaving.value = false
  }
}

async function toggleDemoTodo(todo: DemoTodo) {
  try {
    const result = await request<{ data: DemoTodo; note: string }>(`/demo/todos/${todo.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !todo.completed }),
    })
    demoMessage.value = result.note
    await loadDemoTodos()
  } catch (error) {
    demoMessage.value = error instanceof Error ? error.message : 'Could not update the demo item.'
  }
}

async function deleteDemoTodo(todo: DemoTodo) {
  try {
    const result = await request<{ note: string }>(`/demo/todos/${todo.id}`, { method: 'DELETE' })
    demoTodos.value = demoTodos.value.filter((item) => item.id !== todo.id)
    demoMessage.value = result.note
  } catch (error) {
    demoMessage.value = error instanceof Error ? error.message : 'Could not delete the demo item.'
  }
}

onMounted(async () => {
  if (route.query.google === 'connected') noticeMessage.value = 'Google Calendar connected. Your task list is ready.'
  if (route.query.google === 'error') errorMessage.value = 'Google authorization did not finish. Check the OAuth setup and try again.'
  await loadCalendar()
  if (route.query.google) await navigateTo('/', { replace: true })
})

watch(activeView, (view) => {
  if (view === 'api' && !demoTodos.value.length) void loadDemoTodos()
})
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#top" aria-label="Daymark home">
        <span class="brand-mark"><span></span><span></span><span></span><span></span></span>
        <span>daymark</span>
      </a>

      <div class="workspace-label">YOUR WORKSPACE</div>
      <nav class="main-nav" aria-label="Main navigation">
        <button class="nav-item" :class="{ active: activeView === 'calendar' }" @click="activeView = 'calendar'">
          <span class="nav-icon">▦</span><span>My tasks</span><span class="nav-count">{{ openCount }}</span>
        </button>
        <button class="nav-item" :class="{ active: activeView === 'api' }" @click="activeView = 'api'">
          <span class="nav-icon code-icon">⌘</span><span>API playground</span>
        </button>
      </nav>

      <div class="sidebar-spacer"></div>

      <section class="connection-card">
        <div class="connection-title"><span class="connection-dot" :class="{ online: connectedUser }"></span> GOOGLE CALENDAR</div>
        <template v-if="connectedUser">
          <div class="connected-person">
            <img v-if="connectedUser.picture" :src="connectedUser.picture" alt="" class="avatar">
            <div v-else class="avatar initials">{{ connectedUser.name.slice(0, 1) }}</div>
            <div class="person-copy"><strong>{{ connectedUser.name }}</strong><span>{{ connectedUser.email }}</span></div>
          </div>
          <button class="text-button disconnect" @click="disconnectGoogle">Disconnect</button>
        </template>
        <template v-else>
          <p>Save tasks straight to your personal calendar.</p>
          <a v-if="googleConfigured" class="connect-button" :href="`${apiBase}/auth/google`">Connect account <span>↗</span></a>
          <p v-else class="setup-reminder">Add Google OAuth values to <code>backend/.env</code> to connect.</p>
        </template>
      </section>

      <div class="sidebar-footer"><span class="footer-spark">✳</span> A little more room to think.</div>
    </aside>

    <main id="top" class="main-content">
      <header class="topbar">
        <div class="breadcrumb"><span>Workspace</span><span class="crumb-divider">/</span><strong>{{ activeView === 'calendar' ? 'My tasks' : 'API playground' }}</strong></div>
        <div class="topbar-right"><span class="local-label"><span class="tiny-dot"></span> LOCAL DEMO</span><span class="top-avatar">D</span></div>
      </header>

      <section v-if="activeView === 'calendar'" class="content-wrap">
        <div class="page-heading">
          <div>
            <p class="eyebrow">{{ todayLabel }}</p>
            <h1>Your day, <em>in focus.</em></h1>
            <p class="subheading">A clear place for the things you want to get done.</p>
          </div>
          <button class="primary-button" :disabled="!connectedUser" @click="beginCreate"><span class="plus">＋</span> New task</button>
        </div>

        <div class="summary-strip">
          <div class="summary-stat"><span class="stat-number">{{ openCount }}</span><span class="stat-label">to do</span></div>
          <span class="summary-divider"></span>
          <div class="summary-stat"><span class="stat-number">{{ completedCount }}</span><span class="stat-label">completed</span></div>
          <span class="summary-note"><span class="calendar-mark">▦</span> Synced with Google Calendar</span>
        </div>

        <div v-if="errorMessage" class="feedback error-feedback" role="alert"><span>!</span>{{ errorMessage }}</div>
        <div v-if="noticeMessage" class="feedback success-feedback" role="status"><span>✓</span>{{ noticeMessage }}<button aria-label="Dismiss message" @click="noticeMessage = ''">×</button></div>

        <section class="task-section">
          <div class="section-heading"><div><span class="section-kicker">YOUR LIST</span><h2>Upcoming tasks</h2></div><span class="task-total">{{ todos.length }} {{ todos.length === 1 ? 'task' : 'tasks' }}</span></div>

          <div v-if="loading" class="empty-state loading-state"><span class="loader"></span><strong>Checking your calendar…</strong><p>One moment while we get things in order.</p></div>

          <div v-else-if="!connectedUser" class="empty-state connect-empty">
            <div class="empty-illustration"><span class="sun-disc"></span><span class="paper-card"><i></i><i></i><i></i></span><span class="tiny-star">✳</span></div>
            <span class="section-kicker">A FRESH START</span><h3>Bring your calendar into focus.</h3>
            <p>Connect Google Calendar to create and manage tasks in the events you already use.</p>
            <a v-if="googleConfigured" class="primary-button" :href="`${apiBase}/auth/google`">Connect Google Calendar <span>↗</span></a>
            <p v-else class="setup-reminder">Add Google OAuth values to <code>backend/.env</code>, then refresh this page.</p>
          </div>

          <div v-else-if="todos.length === 0" class="empty-state">
            <div class="empty-illustration"><span class="sun-disc"></span><span class="paper-card"><i></i><i></i><i></i></span><span class="tiny-star">✳</span></div>
            <span class="section-kicker">A CLEAR SLATE</span><h3>Nothing on the list. Yet.</h3>
            <p>Make a little space for your next idea. Your tasks will show up here and in Google Calendar.</p>
            <button class="primary-button" @click="beginCreate">Add your first task <span>＋</span></button>
          </div>

          <div v-else class="task-list">
            <article v-for="todo in todos" :key="todo.id" class="task-row" :class="{ completed: todo.completed }">
              <button class="check-button" :aria-label="todo.completed ? 'Mark task incomplete' : 'Mark task complete'" @click="toggleTodo(todo)"><span v-if="todo.completed">✓</span></button>
              <div class="task-main"><div class="task-title-line"><h3>{{ todo.title }}</h3><span v-if="todo.completed" class="done-chip">DONE</span></div><p v-if="todo.description" class="task-description">{{ todo.description }}</p><div class="task-meta"><span class="date-pill"><span>◷</span>{{ formatDay(todo.dueAt) }}</span><span class="task-time">{{ formatTime(todo.dueAt) }}</span></div></div>
              <div class="task-actions"><button aria-label="Edit task" title="Edit task" @click="beginEdit(todo)">✎</button><button aria-label="Delete task" title="Delete task" @click="deleteTodo(todo)">⌫</button></div>
            </article>
          </div>
        </section>

        <footer class="page-footer"><span>Make today count, one small thing at a time.</span><span>DAYMARK <i>·</i> 01</span></footer>
      </section>

      <section v-else class="content-wrap api-page">
        <div class="page-heading">
          <div><p class="eyebrow">SECONDARY API · POSTMAN DEMO</p><h1>Try the <em>API.</em></h1><p class="subheading">A small CRUD demo wired through the NestJS backend.</p></div>
          <button class="secondary-button" :disabled="demoLoading" @click="loadDemoTodos">↻ Refresh data</button>
        </div>
        <div class="api-info-card"><div class="api-icon">{ }</div><div><strong>JSONPlaceholder · /todos</strong><p>GET, POST, PATCH and DELETE are forwarded by the backend. This public practice API returns simulated write responses; writes do not persist.</p></div><span class="api-status"><i></i> PUBLIC</span></div>
        <div class="feedback api-note" role="note"><span>i</span>{{ demoMessage || 'Loading example tasks from the public API…' }}</div>
        <section class="task-section demo-section">
          <div class="section-heading"><div><span class="section-kicker">REMOTE SAMPLE DATA</span><h2>Todo records</h2></div><span class="task-total">{{ demoTodos.length }} shown</span></div>
          <form class="demo-form" @submit.prevent="addDemoTodo"><label class="sr-only" for="demo-title">New demo todo title</label><input id="demo-title" v-model="demoTitle" maxlength="120" placeholder="Add a sample todo…"><button class="primary-button" :disabled="demoSaving || !demoTitle.trim()">{{ demoSaving ? 'Sending…' : 'POST todo' }}</button></form>
          <div v-if="demoLoading" class="empty-state loading-state"><span class="loader"></span><strong>Fetching public todos…</strong></div>
          <div v-else class="task-list demo-list">
            <article v-for="todo in demoTodos" :key="todo.id" class="task-row" :class="{ completed: todo.completed }"><button class="check-button" :aria-label="todo.completed ? 'Mark sample incomplete' : 'Mark sample complete'" @click="toggleDemoTodo(todo)"><span v-if="todo.completed">✓</span></button><div class="task-main"><div class="task-title-line"><h3>{{ todo.title }}</h3><span class="demo-id">ID {{ todo.id }}</span></div><div class="task-meta"><span class="date-pill">USER {{ todo.userId }}</span></div></div><div class="task-actions"><button aria-label="Delete sample todo" title="Delete sample todo" @click="deleteDemoTodo(todo)">⌫</button></div></article>
            <div v-if="!demoTodos.length" class="empty-state compact-empty"><p>No sample rows returned.</p></div>
          </div>
        </section>
        <footer class="page-footer"><span>Request and response details are documented in the project README.</span><span>API PLAYGROUND <i>·</i> 02</span></footer>
      </section>
    </main>

    <div v-if="editorOpen" class="overlay" @click.self="editorOpen = false">
      <section class="editor-panel" role="dialog" aria-modal="true" :aria-label="editingTodo ? 'Edit task' : 'Create task'">
        <div class="editor-top"><div><span class="section-kicker">{{ editingTodo ? 'MAKE A CHANGE' : 'MAKE SOME SPACE' }}</span><h2>{{ editingTodo ? 'Edit task' : 'New task' }}</h2></div><button class="close-button" aria-label="Close editor" @click="editorOpen = false">×</button></div>
        <form class="editor-form" @submit.prevent="saveTodo">
          <label>What needs doing?<input v-model="editor.title" maxlength="120" required placeholder="e.g. Send the project update"></label>
          <label>When is it due?<input v-model="editor.dueAt" type="datetime-local" required></label>
          <label>Notes <span class="optional">OPTIONAL</span><textarea v-model="editor.description" maxlength="1000" rows="4" placeholder="Add a little context…"></textarea></label>
          <p class="editor-hint"><span>▦</span> This task will be saved as an event in your Google Calendar.</p>
          <div class="editor-actions"><button type="button" class="secondary-button" @click="editorOpen = false">Cancel</button><button class="primary-button" :disabled="saving || !editor.title.trim()">{{ saving ? 'Saving…' : editingTodo ? 'Save changes' : 'Create task' }}</button></div>
        </form>
      </section>
    </div>
  </div>
</template>
