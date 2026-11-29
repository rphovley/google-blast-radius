(() => {
  const CARD = 'a[href*="/connections/link/"]'
  const HEADING = 'h1, h2, h3, h4, [role="heading"]'
  const MAX_NAME_LENGTH = 64
  const MAX_NAME_WORDS = 8
  const EMPTY_HELP =
    'No app names found. Scroll to the very bottom of myaccount.google.com/connections so every entry loads, then click this bookmark again.'
  const firstLine = (node) =>
    (node.innerText || node.textContent || '').split('\n').map((line) => line.trim()).find(Boolean) || ''
  const isPlausibleName = (name) =>
    name !== '' && name.length <= MAX_NAME_LENGTH && name.split(/\s+/).length <= MAX_NAME_WORDS
  const seen = new Set()
  const names = []
  for (const card of document.querySelectorAll(CARD)) {
    const name = firstLine(card.querySelector(HEADING) || card)
    if (!isPlausibleName(name) || seen.has(name.toLowerCase())) continue
    seen.add(name.toLowerCase())
    names.push(name)
  }
  if (names.length === 0) return alert(EMPTY_HELP)

  const text = names.join('\n')
  const copyViaSelection = () => {
    const field = document.body.appendChild(document.createElement('textarea'))
    field.value = text
    field.style.cssText = 'position:fixed;top:0;opacity:0'
    field.select()
    const copied = document.execCommand('copy')
    field.remove()
    return copied
  }
  const report = (copied) =>
    alert(copied
      ? 'Copied ' + names.length + ' app names. Paste them into Blast Radius step 2.'
      : 'Could not reach the clipboard. Select the ' + names.length + ' names and copy them by hand.')

  if (copyViaSelection()) report(true)
  else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => report(true), () => report(false))
  else report(false)
})()
