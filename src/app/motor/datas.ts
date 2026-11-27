// Datas sempre como texto AAAA-MM-DD (o que o <input type="date"> entrega). Conta em dias UTC pra fuso não mudar o resultado.

const DIA_MS = 86_400_000
const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/

/** Dias desde 1970-01-01, ou null se a data não existe (31/02, texto solto). */
export function diaDe(iso: unknown): number | null {
  if (typeof iso !== 'string') return null
  const m = FORMATO.exec(iso)
  if (!m) return null
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = Date.UTC(ano, mes - 1, dia)
  const d = new Date(t)
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null
  return t / DIA_MS
}

/** A data local de hoje em AAAA-MM-DD. */
export function isoDe(data: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`
}

/** Troca "hoje" pela data do relógio. */
export function resolverData(valor: string, hoje: Date): string {
  return valor === 'hoje' ? isoDe(hoje) : valor
}

export function formatarData(iso: string): string {
  const m = FORMATO.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

export function ehDataValida(valor: string): boolean {
  return valor === 'hoje' || diaDe(valor) !== null
}

/** Anos completos entre o nascimento e hoje. */
export function idade(nascimento: unknown, hoje: Date): number | null {
  if (diaDe(nascimento) === null) return null
  const [a, m, d] = (nascimento as string).split('-').map(Number)
  const hojeIso = isoDe(hoje).split('-').map(Number)
  let anos = hojeIso[0] - a
  if (hojeIso[1] < m || (hojeIso[1] === m && hojeIso[2] < d)) anos--
  return anos < 0 ? null : anos
}
