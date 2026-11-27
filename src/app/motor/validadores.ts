import { AbstractControl, FormArray, ValidationErrors, ValidatorFn } from '@angular/forms'
import { avaliar, estaPreenchido } from './condicoes'
import { diaDe, resolverData } from './datas'
import type { Campo, Condicao, ValidacaoCruzada } from './tipos'

// Os validadores devolvem chaves próprias (obrigatorio, minimo, cpf...) em vez das do Angular,
// pra que a mensagem em português saia de um lugar só (erros.ts).

/** CPF com dígitos verificadores certos. Aceita só números ou o formato 000.000.000-00. */
export function cpfValido(valor: string): boolean {
  if (!/^\s*\d{3}\.?\d{3}\.?\d{3}-?\d{2}\s*$/.test(valor)) return false
  const d = valor.replace(/\D/g, '')
  // 111.111.111-11 passa na conta, mas não é CPF.
  if (/^(\d)\1{10}$/.test(d)) return false
  const digito = (n: number) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10])
}

const vazio = (v: unknown) => !estaPreenchido(v)

export function obrigatorio(): ValidatorFn {
  return (c) => (vazio(c.value) ? { obrigatorio: true } : null)
}

/** Obrigatório só quando a condição vale. A condição é lida na hora da validação, a partir do grupo do campo. */
export function obrigatorioSe(condicao: Condicao): ValidatorFn {
  return (c) => (c.parent && avaliar(condicao, c.parent) && vazio(c.value) ? { obrigatorio: true } : null)
}

export function comprimento(minimo?: number, maximo?: number): ValidatorFn {
  return (c) => {
    const v = typeof c.value === 'string' ? c.value.trim() : ''
    if (!v) return null
    if (minimo !== undefined && v.length < minimo) return { minimo: { exigido: minimo, atual: v.length } }
    if (maximo !== undefined && v.length > maximo) return { maximo: { exigido: maximo, atual: v.length } }
    return null
  }
}

export function faixa(min?: number, max?: number): ValidatorFn {
  return (c) => {
    const v = c.value
    if (typeof v !== 'number') return null
    if (min !== undefined && v < min) return { min: { exigido: min } }
    if (max !== undefined && v > max) return { max: { exigido: max } }
    return null
  }
}

export function faixaDeData(min: string | undefined, max: string | undefined, hoje: () => Date): ValidatorFn {
  return (c) => {
    const dia = diaDe(c.value)
    if (dia === null) return null
    const agora = hoje()
    if (min !== undefined) {
      const m = resolverData(min, agora)
      if (dia < (diaDe(m) ?? -Infinity)) return { min: { exigido: m, data: true } }
    }
    if (max !== undefined) {
      const m = resolverData(max, agora)
      if (dia > (diaDe(m) ?? Infinity)) return { max: { exigido: m, data: true } }
    }
    return null
  }
}

export function padrao(regex: string): ValidatorFn {
  const re = new RegExp(regex)
  return (c) => (typeof c.value === 'string' && c.value !== '' && !re.test(c.value) ? { padrao: true } : null)
}

// Simples de propósito: e-mail de verdade só se confirma mandando um e-mail.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export function email(): ValidatorFn {
  return (c) => (typeof c.value === 'string' && c.value !== '' && !EMAIL.test(c.value.trim()) ? { email: true } : null)
}

export function cpf(): ValidatorFn {
  return (c) => (typeof c.value === 'string' && c.value.trim() !== '' && !cpfValido(c.value) ? { cpf: true } : null)
}

export function itens(minItens?: number, maxItens?: number): ValidatorFn {
  return (c) => {
    if (!(c instanceof FormArray)) return null
    if (minItens !== undefined && c.length < minItens) return { minItens: { exigido: minItens } }
    if (maxItens !== undefined && c.length > maxItens) return { maxItens: { exigido: maxItens } }
    return null
  }
}

/** Chave do erro cruzado no grupo: o grupo guarda e o campo de destino mostra. */
export const chaveCruzada = (campo: string) => `cruzada:${campo}`

function comparavel(v: unknown): number | null {
  if (typeof v === 'number') return v
  return diaDe(v)
}

/**
 * Validação cruzada no grupo (ex.: fim depois do início). Fica no grupo e não no campo porque depende de dois valores;
 * a tela mostra a mensagem junto do campo de destino.
 */
export function cruzadas(regras: ValidacaoCruzada[], campos: Campo[]): ValidatorFn {
  const rotulo = (nome: string) => campos.find((c) => c.nome === nome)?.rotulo ?? nome
  return (grupo: AbstractControl): ValidationErrors | null => {
    const erros: ValidationErrors = {}
    for (const regra of regras) {
      const alvo = grupo.get(regra.campo)
      if (!alvo || alvo.disabled || vazio(alvo.value)) continue

      if (regra.tipo === 'depois') {
        const base = grupo.get(regra.de)
        if (!base || base.disabled) continue
        const a = comparavel(base.value)
        const b = comparavel(alvo.value)
        if (a === null || b === null) continue
        if (regra.permiteIgual ? b < a : b <= a) {
          erros[chaveCruzada(regra.campo)] =
            regra.mensagem ??
            `${rotulo(regra.campo)} precisa ser ${regra.permiteIgual ? 'igual ou depois de' : 'depois de'} ${rotulo(regra.de)}.`
        }
      } else {
        const base = grupo.get(regra.a)
        if (!base || base.disabled) continue
        if (String(alvo.value).trim() !== String(base.value).trim()) {
          erros[chaveCruzada(regra.campo)] = regra.mensagem ?? `${rotulo(regra.campo)} não confere com ${rotulo(regra.a)}.`
        }
      }
    }
    return Object.keys(erros).length ? erros : null
  }
}
