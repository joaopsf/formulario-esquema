import { AbstractControl, FormArray } from '@angular/forms'
import { resolver, valorEfetivo } from './condicoes'
import { diaDe, idade } from './datas'
import type { Calculo } from './tipos'

function numero(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null
  if (typeof valor === 'string' && valor.trim() !== '') {
    const n = Number(valor.replace(',', '.'))
    return Number.isFinite(n) ? n : null
  }
  return null
}

// Centavos sem ruído de ponto flutuante: 0.1 + 0.2 vira 0.3.
const arredondar = (n: number) => Math.round(n * 100) / 100

/** Resultado de um campo calculado, ou null quando ainda falta dado pra calcular. */
export function calcular(calculo: Calculo, escopo: AbstractControl, hoje: Date): number | null {
  const valorDe = (nome: string) => valorEfetivo(resolver(nome, escopo))

  if ('soma' in calculo) {
    const ns = calculo.soma.map((n) => numero(valorDe(n)))
    if (ns.every((n) => n === null)) return null
    return arredondar(ns.reduce<number>((t, n) => t + (n ?? 0), 0))
  }
  if ('subtrai' in calculo) {
    const a = numero(valorDe(calculo.subtrai[0]))
    if (a === null) return null
    return arredondar(a - (numero(valorDe(calculo.subtrai[1])) ?? 0))
  }
  if ('multiplica' in calculo) {
    const ns = calculo.multiplica.map((n) => numero(valorDe(n)))
    if (ns.some((n) => n === null)) return null
    return arredondar(ns.reduce<number>((t, n) => t * (n as number), 1))
  }
  if ('somaDaLista' in calculo) {
    const lista = resolver(calculo.somaDaLista, escopo)
    if (!(lista instanceof FormArray) || lista.disabled) return null
    let total = 0
    for (const item of lista.controls) {
      const c = item.get(calculo.campo)
      total += numero(valorEfetivo(c)) ?? 0
    }
    return arredondar(total)
  }
  if ('contaItens' in calculo) {
    const lista = resolver(calculo.contaItens, escopo)
    return lista instanceof FormArray && lista.enabled ? lista.length : 0
  }
  if ('diasEntre' in calculo) {
    const inicio = diaDe(valorDe(calculo.diasEntre[0]))
    const fim = diaDe(valorDe(calculo.diasEntre[1]))
    return inicio === null || fim === null ? null : fim - inicio
  }
  return idade(valorDe(calculo.idade), hoje)
}

/** Nomes de campo que um cálculo lê (pra conferir o esquema). */
export function camposDoCalculo(calculo: Calculo): string[] {
  if ('soma' in calculo) return calculo.soma
  if ('subtrai' in calculo) return calculo.subtrai
  if ('multiplica' in calculo) return calculo.multiplica
  if ('somaDaLista' in calculo) return [calculo.somaDaLista]
  if ('contaItens' in calculo) return [calculo.contaItens]
  if ('diasEntre' in calculo) return calculo.diasEntre
  return [calculo.idade]
}
