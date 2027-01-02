// Production only. Use cookieless measurement unless storage was explicitly granted.
export function startAnalytics(id, report = () => {}) {
  if (location.origin !== 'https://turbotoot.tsilva.eu') return
  const disabled = 'ga-disable-' + id
  let preference
  try { preference = localStorage.getItem('analytics-consent:' + id) } catch {}
  if (window[disabled] || preference === 'denied' || navigator.globalPrivacyControl ||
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
    analytics_storage: preference === 'granted' ? 'granted' : 'denied',
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
  })
  window.gtag('js', new Date())
  // Send exactly one page view. Keep private race fragments and referrers out of the tag.
  const page = { page_location: location.origin + '/', page_referrer: '', page_title: 'Turbo Toot' }
  window.gtag('config', id, {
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
