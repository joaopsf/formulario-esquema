import { AbstractControl, FormArray } from '@angular/forms'
import type { Condicao, Primitivo } from './tipos'

/**
 * Acha o controle de um nome usado numa condição ou cálculo.
 * Procura primeiro no mesmo grupo (num item de lista, isso é o próprio item) e depois a partir da raiz,
 * então "idade" dentro de um dependente é a idade do dependente, e "tipoPessoa" é o da raiz.
 */
export function resolver(caminho: string, escopo: AbstractControl | null): AbstractControl | null {
  if (!escopo) return null
  return escopo.get(caminho) ?? escopo.root.get(caminho)
}

/** Valor que vale pras regras: campo escondido conta como vazio. */
export function valorEfetivo(controle: AbstractControl | null): unknown {
  if (!controle || controle.disabled) return null
  if (controle instanceof FormArray) return controle.controls.filter((c) => c.enabled).map((c) => c.value)
  return controle.value
}

export function estaPreenchido(valor: unknown): boolean {
  if (valor === null || valor === undefined || valor === false) return false
  if (typeof valor === 'string') return valor.trim() !== ''
  if (Array.isArray(valor)) return valor.length > 0
  return true
}

function iguais(valor: unknown, esperado: Primitivo): boolean {
  if (valor === esperado) return true
  if (valor === null || valor === undefined || valor === '' || esperado === null) return false
  return String(valor) === String(esperado)
}

export function avaliar(condicao: Condicao, escopo: AbstractControl | null): boolean {
  if ('todas' in condicao) return condicao.todas.every((c) => avaliar(c, escopo))
  if ('alguma' in condicao) return condicao.alguma.some((c) => avaliar(c, escopo))

  const valor = valorEfetivo(resolver(condicao.campo, escopo))
  if ('igual' in condicao) return iguais(valor, condicao.igual)
  if ('diferente' in condicao) return !iguais(valor, condicao.diferente)
  if ('em' in condicao) return condicao.em.some((e) => iguais(valor, e))
  if ('preenchido' in condicao) return estaPreenchido(valor) === condicao.preenchido
  if ('maiorQue' in condicao) return typeof valor === 'number' && valor > condicao.maiorQue
  return typeof valor === 'number' && valor < condicao.menorQue
}

/** Nomes de campo que uma condição usa (pra conferir o esquema). */
export function camposDaCondicao(condicao: Condicao): string[] {
  if ('todas' in condicao) return condicao.todas.flatMap(camposDaCondicao)
  if ('alguma' in condicao) return condicao.alguma.flatMap(camposDaCondicao)
  return [condicao.campo]
}
