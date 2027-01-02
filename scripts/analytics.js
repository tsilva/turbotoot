// Production only. Use cookieless measurement unless storage was explicitly granted.
export function startAnalytics(id) {
  if (location.origin !== 'https://turbotoot.tsilva.eu') return
  const disabled = 'ga-disable-' + id
  let preference
  try { preference = localStorage.getItem('analytics-consent:' + id) } catch {}
  if (window[disabled] || preference === 'denied' || navigator.globalPrivacyControl ||
      navigator.doNotTrack === '1') {
    window[disabled] = true
    return
  }
  window.dataLayer ??= []
  window.gtag ??= function () { window.dataLayer.push(arguments) }
  window.gtag('consent', 'default', {
    analytics_storage: preference === 'granted' ? 'granted' : 'denied',
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
  })
  window.gtag('js', new Date())
  window.gtag('config', id, {
    page_location: location.origin + '/', page_referrer: '', page_title: 'Turbo Toot',
    send_page_view: true, allow_google_signals: false, allow_ad_personalization_signals: false
  })
  const tag = document.createElement('script')
  tag.async = true
  tag.referrerPolicy = 'no-referrer'
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id)
  document.head.append(tag)
}
