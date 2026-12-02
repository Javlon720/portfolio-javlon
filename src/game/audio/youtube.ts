/* YouTube havolasidan video ID ni ajratib oladi. Configda (audio.sources.ts → playlist)
   to'liq link ham, faqat ID ham yozish mumkin. */

const ID = /^[\w-]{11}$/

/** 'https://www.youtube.com/watch?v=…', 'https://youtu.be/…', '/shorts/…', '/embed/…' yoki ID o'zi → ID. Noto'g'ri bo'lsa null */
export function youtubeId(input: string): string | null {
  const value = input.trim()
  if (ID.test(value)) return value
  try {
    const url = new URL(value)
    const host = url.hostname.replace(/^(www|m|music)\./, '')
    let id: string | null | undefined
    if (host === 'youtu.be') id = url.pathname.split('/')[1]
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com')
      id = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/)?.[1]
    return id && ID.test(id) ? id : null
  } catch {
    return null
  }
}
