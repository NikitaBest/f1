/** Путь к веб-версии ассета (.webp). Исходник (.jpg/.png) остаётся в /public. */
export function webSrc(src: string): string {
  if (!src) return src
  // уже webp / svg / data
  if (/\.webp($|\?)/i.test(src) || /\.svg($|\?)/i.test(src) || src.startsWith('data:')) return src
  return src.replace(/\.(jpe?g|png)(?=$|\?)/i, '.webp')
}

/** Для CSS url("...") */
export function webUrl(src: string): string {
  return `url("${webSrc(src)}")`
}
