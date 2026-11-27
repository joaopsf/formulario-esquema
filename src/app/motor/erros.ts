import { AbstractControl, ValidationErrors } from '@angular/forms'
import { formatarData } from './datas'
import { chaveCruzada } from './validadores'
import type { Campo, Caminho, Grupo, Lista, TipoErro } from './tipos'

// Ordem em que os erros aparecem: o mais útil primeiro (não adianta falar de formato se está vazio).
const ORDEM: TipoErro[] = ['obrigatorio', 'email', 'cpf', 'padrao', 'minimo', 'maximo', 'min', 'max', 'minItens', 'maxItens']

const num = (n: unknown) => (typeof n === 'number' ? n.toLocaleString('pt-BR') : String(n))

function padrao(campo: Campo, tipo: TipoErro, detalhe: unknown): string {
  const d = (detalhe ?? {}) as { exigido?: unknown; data?: boolean }
  switch (tipo) {
    case 'obrigatorio':
      if (campo.tipo === 'checkbox') return 'Marque esta opção para continuar.'
      if (campo.tipo === 'select' || campo.tipo === 'radio') return 'Escolha uma opção.'
      return 'Preencha este campo.'
    case 'email':
      return 'Digite um e-mail válido, como nome@empresa.com.'
    case 'cpf':
      return 'CPF inválido. Confira os números.'
    case 'padrao':
      return campo.tipo === 'texto' && campo.padrao ? campo.padrao.mensagem : 'Formato inválido.'
    case 'minimo':
      return `Use pelo menos ${num(d.exigido)} caracteres.`
    case 'maximo':
      return `Use no máximo ${num(d.exigido)} caracteres.`
    case 'min':
      return d.data ? `A data não pode ser antes de ${formatarData(String(d.exigido))}.` : `O mínimo é ${num(d.exigido)}.`
    case 'max':
      return d.data ? `A data não pode ser depois de ${formatarData(String(d.exigido))}.` : `O máximo é ${num(d.exigido)}.`
    case 'minItens':
    case 'maxItens': {
      const item = (campo.tipo === 'lista' && campo.rotuloItem?.toLowerCase()) || 'item'
      const n = Number(d.exigido)
      return tipo === 'minItens'
        ? `Adicione pelo menos ${n} ${n === 1 ? item : item + 's'}.`
        : `Pode ter no máximo ${n} ${n === 1 ? item : item + 's'}.`
    }
  }
}

/** A mensagem que a pessoa lê. O esquema pode trocar qualquer uma em `mensagens`. */
export function mensagemDeErro(campo: Campo, erros: ValidationErrors | null): string | null {
  if (!erros) return null
  const tipo = ORDEM.find((t) => erros[t] !== undefined)
  if (!tipo) return null
  const proprio = 'mensagens' in campo ? campo.mensagens?.[tipo] : undefined
  return proprio ?? padrao(campo, tipo, erros[tipo])
}

/** Erro cruzado que o grupo guardou pra este campo (ex.: fim antes do início). */
export function erroCruzado(grupo: AbstractControl | null, nome: string): string | null {
  const msg: unknown = grupo?.errors?.[chaveCruzada(nome)]
  return typeof msg === 'string' ? msg : null
}

export interface ErroDeCampo {
  caminho: Caminho
  rotulo: string
  mensagem: string
}

/**
 * Todos os erros do form, na ordem em que os campos aparecem na tela.
 * Serve pro resumo de erros e pra mandar o foco pro primeiro.
 */
export function listarErros(form: Grupo, campos: Campo[]): ErroDeCampo[] {
  const saida: ErroDeCampo[] = []
  coletar(form, campos, [], '', saida)
  return saida
}

function coletar(grupo: Grupo, campos: Campo[], base: Caminho, prefixo: string, saida: ErroDeCampo[]): void {
  for (const campo of campos) {
    const controle = grupo.controls[campo.nome]
    if (!controle || controle.disabled) continue
    const caminho = [...base, campo.nome]
    const rotulo = prefixo + campo.rotulo

    if (campo.tipo === 'grupo') {
      coletar(controle as Grupo, campo.campos, caminho, prefixo, saida)
      continue
    }
    if (campo.tipo === 'lista') {
      const lista = controle as Lista
      const msg = mensagemDeErro(campo, lista.errors)
      if (msg) saida.push({ caminho, rotulo, mensagem: msg })
      const item = campo.rotuloItem ?? 'Item'
      lista.controls.forEach((g, i) => coletar(g, campo.campos, [...caminho, i], `${prefixo}${item} ${i + 1}: `, saida))
      continue
    }
    const msg = mensagemDeErro(campo, controle.errors) ?? erroCruzado(grupo, campo.nome)
    if (msg) saida.push({ caminho, rotulo, mensagem: msg })
  }
}
