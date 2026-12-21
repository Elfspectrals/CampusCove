import type { Router } from 'vue-router'

/**
 * Calls `view(path)` for the page shown once `loaded` has resolved and the router has settled, then for every later
 * change of path. The first page waits for the router: on a deep link (a reload of /game, say) the tracker can load
 * before the first navigation ends, while the current route is still the start location "/". Pages shown before
 * `loaded` are not counted, and neither is a navigation that a guard stopped.
 */
export function watchPageViews(router: Router, loaded: Promise<unknown>, view: (path: string) => void): void {
  let started = false
  void loaded.then(async () => {
    const settled = await router.isReady().then(
      () => true,
      () => false, // the first navigation threw: there is no page to count yet, afterEach counts the next one
    )
    started = true
    if (settled) view(router.currentRoute.value.path)
  })
  router.afterEach((to, from, failure) => {
    if (started && !failure && to.path !== from.path) view(to.path)
  })
}
