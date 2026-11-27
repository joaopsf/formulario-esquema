import { AbstractControl, FormArray, FormControl, FormGroup, ValidatorFn } from '@angular/forms'
import { calcular } from './calculos'
import { avaliar } from './condicoes'
import * as v from './validadores'
import type { Campo, CampoLista, Controle, ControleDe, ControleNumero, Esquema, Grupo, Lista, ValidacaoCruzada } from './tipos'

export type Relogio = () => Date
const agora: Relogio = () => new Date()

// ---------------------------------------------------------------------------
// Esquema vira FormGroup
// ---------------------------------------------------------------------------

function validadoresDe(campo: Campo, hoje: Relogio): ValidatorFn[] {
  if (campo.tipo === 'grupo' || campo.tipo === 'lista') return []
  const lista: ValidatorFn[] = []
  if (campo.obrigatorio) lista.push(v.obrigatorio())
  if (campo.obrigatorioSe) lista.push(v.obrigatorioSe(campo.obrigatorioSe))

  switch (campo.tipo) {
    case 'texto':
      if (campo.minimo !== undefined || campo.maximo !== undefined) lista.push(v.comprimento(campo.minimo, campo.maximo))
      if (campo.padrao) lista.push(v.padrao(campo.padrao.regex))
      if (campo.cpf) lista.push(v.cpf())
      break
    case 'email':
      lista.push(v.email())
      break
    case 'numero':
      if (campo.min !== undefined || campo.max !== undefined) lista.push(v.faixa(campo.min, campo.max))
      break
    case 'data':
      if (campo.min !== undefined || campo.max !== undefined) lista.push(v.faixaDeData(campo.min, campo.max, hoje))
      break
  }
  return lista
}

export function construirControle<C extends Campo>(campo: C, hoje?: Relogio): ControleDe<C>
export function construirControle(campo: Campo, hoje?: Relogio): Controle
export function construirControle(campo: Campo, hoje: Relogio = agora): Controle {
  const validators = validadoresDe(campo, hoje)
  switch (campo.tipo) {
    case 'numero':
      return new FormControl<number | null>(campo.valorInicial ?? null, { validators })
    case 'checkbox':
      return new FormControl<boolean>(campo.valorInicial ?? false, { nonNullable: true, validators })
    case 'grupo':
      return construirGrupo(campo.campos, campo.validacoes, hoje)
    case 'lista': {
      const quantos = campo.itensIniciais ?? campo.minItens ?? 0
      const itens = Array.from({ length: quantos }, () => novoItem(campo, hoje))
      return new FormArray<Grupo>(itens, { validators: [v.itens(campo.minItens, campo.maxItens)] })
    }
    default:
      return new FormControl<string>(campo.valorInicial ?? '', { nonNullable: true, validators })
  }
}

export function construirGrupo(campos: Campo[], validacoes: ValidacaoCruzada[] | undefined, hoje: Relogio = agora): Grupo {
  const controles: Record<string, Controle> = {}
  for (const campo of campos) controles[campo.nome] = construirControle(campo, hoje)
  return new FormGroup(controles, { validators: validacoes?.length ? [v.cruzadas(validacoes, campos)] : [] })
}

/** Um item novo de uma lista repetível ("adicionar dependente"). */
export function novoItem(lista: CampoLista, hoje: Relogio = agora): Grupo {
  return construirGrupo(lista.campos, lista.validacoes, hoje)
}

/** Monta o form inteiro e já aplica condicionais e cálculos. */
export function construirFormulario(esquema: Esquema, hoje: Relogio = agora): Grupo {
  const form = construirGrupo(esquema.campos, esquema.validacoes, hoje)
  aplicarRegras(form, esquema, hoje)
  return form
}

// ---------------------------------------------------------------------------
// Regras vivas: visivelSe, valores calculados e revalidação
// ---------------------------------------------------------------------------

// Controles que o motor escondeu por `visivelSe`. Um grupo pode ficar "disabled" só porque todos os filhos
// estão escondidos; guardar quem foi escondido por regra evita confundir os dois casos.
const escondidos = new WeakSet<AbstractControl>()

export function estaEscondido(controle: AbstractControl): boolean {
  return escondidos.has(controle)
}

function aplicarNoGrupo(grupo: Grupo, campos: Campo[], hoje: Date): boolean {
  let mudou = false
  for (const campo of campos) {
    const controle = grupo.controls[campo.nome]
    if (!controle) continue

    const visivel = campo.visivelSe ? avaliar(campo.visivelSe, grupo) : true
    if (!visivel) {
      if (!escondidos.has(controle)) {
        controle.disable({ emitEvent: false })
        escondidos.add(controle)
        mudou = true
      }
      continue
    }
    if (escondidos.has(controle)) {
      escondidos.delete(controle)
      controle.enable({ emitEvent: false })
      mudou = true
    }

    if (campo.tipo === 'numero' && campo.calculado) {
      const valor = calcular(campo.calculado, grupo, hoje)
      if (controle.value !== valor) {
        ;(controle as ControleNumero).setValue(valor, { emitEvent: false })
        mudou = true
      }
    } else if (campo.tipo === 'grupo') {
      mudou = aplicarNoGrupo(controle as Grupo, campo.campos, hoje) || mudou
    } else if (campo.tipo === 'lista') {
      for (const item of (controle as Lista).controls) mudou = aplicarNoGrupo(item, campo.campos, hoje) || mudou
    }
  }
  return mudou
}

function revalidar(controle: AbstractControl): void {
  if (controle instanceof FormGroup || controle instanceof FormArray) {
    for (const filho of Object.values(controle.controls) as AbstractControl[]) revalidar(filho)
  }
  controle.updateValueAndValidity({ onlySelf: true, emitEvent: false })
}

/**
 * Roda depois de cada mudança de valor. Um campo pode depender de outro que também depende de alguém
 * (mostrar A liga um cálculo que mostra B), então repete até nada mudar, com teto pra esquema circular.
 * Usa emitEvent: false pra não disparar valueChanges de novo e entrar em loop.
 */
export function aplicarRegras(form: Grupo, esquema: Esquema, hoje: Relogio = agora): void {
  const data = hoje()
  for (let passada = 0; passada < 10; passada++) {
    if (!aplicarNoGrupo(form, esquema.campos, data)) break
  }
  // obrigatorioSe e as cruzadas leem outros campos: todo mundo valida de novo, de baixo pra cima.
  revalidar(form)
}

// ---------------------------------------------------------------------------
// Editar o esquema não apaga o que já foi digitado
// ---------------------------------------------------------------------------

function garantirItens(grupo: Grupo, campos: Campo[], valor: unknown, hoje: Relogio): void {
  if (!valor || typeof valor !== 'object') return
  const dados = valor as Record<string, unknown>
  for (const campo of campos) {
    const controle = grupo.controls[campo.nome]
    if (campo.tipo === 'grupo') garantirItens(controle as Grupo, campo.campos, dados[campo.nome], hoje)
    if (campo.tipo === 'lista') {
      const lista = controle as Lista
      const antigos = Array.isArray(dados[campo.nome]) ? (dados[campo.nome] as unknown[]) : []
      const teto = campo.maxItens ?? Infinity
      while (lista.length < Math.min(antigos.length, teto)) lista.push(novoItem(campo, hoje), { emitEvent: false })
      while (lista.length > Math.max(antigos.length, campo.minItens ?? 0)) lista.removeAt(lista.length - 1, { emitEvent: false })
      lista.controls.forEach((item, i) => garantirItens(item, campo.campos, antigos[i], hoje))
    }
  }
}

/** Passa os valores do form antigo pro novo, nos campos que continuam existindo. Tipo trocado é ignorado. */
export function restaurarValores(form: Grupo, esquema: Esquema, valorAntigo: unknown, hoje: Relogio = agora): void {
  garantirItens(form, esquema.campos, valorAntigo, hoje)
  copiar(form, valorAntigo)
  aplicarRegras(form, esquema, hoje)
}

function copiar(controle: AbstractControl, valor: unknown): void {
  if (valor === undefined) return
  if (controle instanceof FormGroup) {
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return
    for (const [nome, filho] of Object.entries(controle.controls) as [string, AbstractControl][]) {
      copiar(filho, (valor as Record<string, unknown>)[nome])
    }
  } else if (controle instanceof FormArray) {
    if (!Array.isArray(valor)) return
    controle.controls.forEach((item: AbstractControl, i: number) => copiar(item, valor[i]))
  } else {
    // Não deixa um texto cair num campo que virou número (ou vice-versa) quando a pessoa troca o "tipo".
    // Campo de número começa com null; os outros começam com '' ou false.
    const atual: unknown = controle.value
    const combina = typeof valor === typeof atual || (atual === null && typeof valor === 'number')
    if (combina) controle.setValue(valor, { emitEvent: false })
  }
}
