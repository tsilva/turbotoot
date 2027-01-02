// Production only. Use cookieless measurement unless storage was explicitly granted.
export function startAnalytics(id, report = () => {}) {
  if (location.origin !== 'https://turbotoot.tsilva.eu') return
  const marker = location.hash?.match(/^#ga-check-([0-9a-f-]{36})$/)?.[1]
  if (!marker) return measure(id, report, false)
  history.replaceState(null, '', location.pathname)
  crypto.subtle.digest('SHA-256', new TextEncoder().encode(marker)).then(bytes => {
    const digest = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('')
    if (digest !== 'ef23138ce56b3960de54d83824b7b25dfc0114999370245786ac2baaeec49110') return
    const key = 'qa-view:' + GAME_REVISION
    if (sessionStorage.getItem(key)) return
    const opt = document.createElement('button')
    opt.textContent = 'Consent to one GA4 test page view despite GPC'
    opt.style.cssText = 'position:fixed;top:15px;left:15px;z-index:2147483647;background:white;color:black;padding:16px;pointer-events:auto'
    opt.onclick = e => {
      if (!e.isTrusted || sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
      opt.remove()
      measure(id, message => console.info('Turbo Toot monitoring | ' + message), true)
    }
    document.body.append(opt)
  }).catch(() => {})
}

function measure(id, report, test) {
  const disabled = 'ga-disable-' + id
  let preference
  try { preference = localStorage.getItem('analytics-consent:' + id) } catch {}
  if (window[disabled] || preference === 'denied' || (!test && navigator.globalPrivacyControl) ||
      navigator.doNotTrack === '1') {
    report(navigator.globalPrivacyControl ? 'GA4 off by GPC' :
      navigator.doNotTrack === '1' ? 'GA4 off by DNT' : 'GA4 off by preference')
    window[disabled] = true
    return
  }
  if (document.getElementById('turbo-gtag')) return
  window.dataLayer ??= []
  window.gtag ??= function () { window.dataLayer.push(arguments) }
  window.gtag('consent', 'default', {
    analytics_storage: test || preference === 'granted' ? 'granted' : 'denied',
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
  })
  window.gtag('js', new Date())
  // Send exactly one page view. Keep private race fragments and referrers out of the tag.
  const page = { page_location: location.origin + '/', page_referrer: '', page_title: 'Turbo Toot' }
  window.gtag('config', id, {
    ...(test ? {cookie_domain:'none',cookie_expires:60,cookie_prefix:'ttqa',cookie_update:false} : {}),
    ...page, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false
  })
  window.gtag('event', 'page_view', {
    ...page, send_to: id, event_callback: () => report('GA4 callback')
  })
  const tag = document.createElement('script')
  tag.id = 'turbo-gtag'
  tag.onload = () => report('GA4 tag loaded')
  tag.onerror = () => report('GA4 tag load failed')
  tag.async = true
  tag.referrerPolicy = 'no-referrer'
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id)
  document.head.append(tag)
}
