export default defineNuxtConfig({
  compatibilityDate: '2026-12-10',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE ?? 'http://localhost:3001/api',
    },
  },
  app: {
    head: {
      title: 'Daymark — Todo Calendar',
      meta: [
        { name: 'description', content: 'A calm task planner powered by Google Calendar.' },
        { name: 'theme-color', content: '#f7f7f3' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap',
        },
      ],
    },
  },
})
