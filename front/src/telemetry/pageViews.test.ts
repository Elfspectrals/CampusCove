import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { watchPageViews } from './pageViews.ts'

const page = { render: () => null }

function makeRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page },
      { path: '/login', component: page },
      { path: '/home', component: page },
      { path: '/game', component: page },
      { path: '/blocked', component: page, beforeEnter: () => false },
    ],
  })
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

test('a deep link counts only the page it opens, even when the tracker loads before the router settles', async () => {
  const router = makeRouter()
  const views: string[] = []
  watchPageViews(router, Promise.resolve(), (path) => views.push(path))
  await router.push('/game')
  await settle()
  assert.deepEqual(views, ['/game'])
})

test('pages shown before the tracker loads are not counted, the page shown when it loads is', async () => {
  const router = makeRouter()
  const views: string[] = []
  let load!: () => void
  watchPageViews(router, new Promise<void>((resolve) => (load = resolve)), (path) => views.push(path))
  await router.push('/')
  await router.push('/login')
  assert.deepEqual(views, [])
  load()
  await settle()
  await router.push('/home')
  assert.deepEqual(views, ['/login', '/home'])
})

test('a navigation stopped by a guard, or one that only changes the query, is not a page view', async () => {
  const router = makeRouter()
  const views: string[] = []
  watchPageViews(router, Promise.resolve(), (path) => views.push(path))
  await router.push('/login')
  await settle()
  await router.push('/blocked')
  await router.push('/login?step=2')
  assert.deepEqual(views, ['/login'])
})

test('nothing is counted while the tracker has not loaded (no consent)', async () => {
  const router = makeRouter()
  const views: string[] = []
  watchPageViews(router, new Promise(() => {}), (path) => views.push(path))
  await router.push('/game')
  await router.push('/home')
  await settle()
  assert.deepEqual(views, [])
})
