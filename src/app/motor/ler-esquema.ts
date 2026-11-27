import { camposDoCalculo } from './calculos'
import { camposDaCondicao } from './condicoes'
import { ehDataValida } from './datas'
import type { Campo, Esquema, TipoCampo } from './tipos'

// Lê o texto do editor e devolve um Esquema confiável ou uma lista de erros com linha e coluna.
// O JSON vem de uma pessoa digitando: tudo é conferido aqui, pra que o motor não precise desconfiar de nada.

export interface ErroEsquema {
  mensagem: string
  /** Onde no esquema, ex.: campos[2] "cpf" › opcoes */
  onde?: string
  linha?: number
  coluna?: number
}

export type Leitura = { ok: true; esquema: Esquema } | { ok: false; sintaxe: boolean; erros: ErroEsquema[] }

export function lerEsquema(texto: string): Leitura {
  if (!texto.trim()) {
    return { ok: false, sintaxe: true, erros: [{ mensagem: 'O editor está vazio. Escreva um objeto com "titulo" e "campos".' }] }
  }
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch (e) {
    return { ok: false, sintaxe: true, erros: [erroDeSintaxe(texto, e)] }
  }
  const erros = conferirEsquema(bruto, texto)
  return erros.length ? { ok: false, sintaxe: false, erros } : { ok: true, esquema: bruto as Esquema }
}

// ---------------------------------------------------------------------------
// Sintaxe
// ---------------------------------------------------------------------------

export function linhaColuna(texto: string, posicao: number): { linha: number; coluna: number } {
  const antes = texto.slice(0, posicao).split('\n')
  return { linha: antes.length, coluna: antes[antes.length - 1].length + 1 }
}

function posicaoDe(texto: string, linha: number, coluna: number): number {
  const linhas = texto.split('\n')
  let pos = 0
  for (let i = 0; i < linha - 1 && i < linhas.length; i++) pos += linhas[i].length + 1
  return pos + coluna - 1
}

/** Cada navegador escreve o erro do JSON.parse de um jeito. Aqui vira posição + explicação em português. */
export function erroDeSintaxe(texto: string, e: unknown): ErroEsquema {
  const msg = e instanceof Error ? e.message : String(e)
  let pos: number | null = null
  const porPosicao = /position (\d+)/.exec(msg)
  const porLinha = /line (\d+) column (\d+)/.exec(msg)
  if (porPosicao) pos = Number(porPosicao[1])
  else if (porLinha) pos = posicaoDe(texto, Number(porLinha[1]), Number(porLinha[2]))
  else if (/end of (JSON|data)|unexpected end/i.test(msg)) pos = texto.length
  if (pos === null) return { mensagem: 'JSON inválido. Confira vírgulas, aspas e chaves.' }
  return { mensagem: explicar(texto, pos), ...linhaColuna(texto, Math.min(pos, texto.length)) }
}

function explicar(texto: string, pos: number): string {
  if (pos >= texto.trimEnd().length) return 'O JSON terminou antes da hora. Falta fechar alguma chave }, colchete ] ou aspas.'
  const ch = texto[pos]
  const anterior = texto.slice(0, pos).trimEnd().slice(-1)
  if ((ch === '}' || ch === ']') && anterior === ',') return `Vírgula sobrando antes de "${ch}". No JSON, o último item não leva vírgula.`
  if (ch === "'") return 'Use aspas duplas ("), não simples.'
  if (ch === '\n' || ch === '\r') return 'Texto sem a aspa do final.'
  if (/[A-Za-z_$]/.test(ch) && (anterior === '{' || anterior === ',')) return 'O nome da propriedade precisa estar entre aspas duplas.'
  if ((ch === '"' || ch === '{' || ch === '[') && /["\]}\de]/.test(anterior)) return 'Falta uma vírgula antes deste ponto.'
  if (anterior === '"' && ch !== ':') return 'Falta ":" entre o nome e o valor.'
  return `Caractere inesperado ${JSON.stringify(ch)}.`
}

// ---------------------------------------------------------------------------
// Estrutura
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>
const ehObjeto = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const ehTexto = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const ehNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

const TIPOS: TipoCampo[] = ['texto', 'email', 'numero', 'data', 'select', 'radio', 'checkbox', 'grupo', 'lista']
const BASE = ['nome', 'tipo', 'rotulo', 'ajuda', 'visivelSe']
const PREENCHIVEL = [...BASE, 'obrigatorio', 'obrigatorioSe', 'mensagens', 'valorInicial']
const CHAVES: Record<TipoCampo, string[]> = {
  texto: [...PREENCHIVEL, 'minimo', 'maximo', 'padrao', 'cpf', 'linhas', 'placeholder', 'autocomplete'],
  email: [...PREENCHIVEL, 'placeholder', 'autocomplete'],
  numero: [...PREENCHIVEL, 'min', 'max', 'passo', 'unidade', 'calculado', 'placeholder'],
  data: [...PREENCHIVEL, 'min', 'max'],
  select: [...PREENCHIVEL, 'opcoes'],
  radio: [...PREENCHIVEL, 'opcoes'],
  checkbox: PREENCHIVEL,
  grupo: [...BASE, 'campos', 'validacoes'],
  lista: [...BASE, 'campos', 'validacoes', 'rotuloItem', 'textoAdicionar', 'minItens', 'maxItens', 'itensIniciais'],
}
const CONDICOES = ['igual', 'diferente', 'em', 'preenchido', 'maiorQue', 'menorQue']
const CALCULOS = ['soma', 'subtrai', 'multiplica', 'somaDaLista', 'contaItens', 'diasEntre', 'idade']
const NOME_VALIDO = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Distância de edição, pra sugerir "obrigatorio" quando alguém escreve "obrigatoro". */
function distancia(a: string, b: string): number {
  const linha = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diag = linha[0]
    linha[0] = i
    for (let j = 1; j <= b.length; j++) {
      const acima = linha[j]
      linha[j] = Math.min(linha[j] + 1, linha[j - 1] + 1, diag + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1))
      diag = acima
    }
  }
  return linha[b.length]
}

export function sugerir(errado: string, opcoes: string[]): string | null {
  let melhor: string | null = null
  let menor = Infinity
  for (const o of opcoes) {
    const d = distancia(errado, o)
    if (d < menor) [melhor, menor] = [o, d]
  }
  return menor <= Math.max(2, Math.floor(errado.length / 3)) ? melhor : null
}

class Conferencia {
  readonly erros: ErroEsquema[] = []
  constructor(private readonly texto: string) {}

  erro(onde: string, mensagem: string, nome?: string): void {
    this.erros.push({ onde, mensagem, ...this.localizar(nome) })
  }

  /** Aponta pra linha do `"nome": "..."` do campo, pra dar pra clicar no erro e ir até ele. */
  private localizar(nome?: string): { linha?: number; coluna?: number } {
    if (!nome) return {}
    const re = new RegExp(`"nome"\\s*:\\s*${JSON.stringify(nome).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
    const m = re.exec(this.texto)
    return m ? linhaColuna(this.texto, m.index) : {}
  }
}

function conferirEsquema(bruto: unknown, texto: string): ErroEsquema[] {
  const c = new Conferencia(texto)
  if (!ehObjeto(bruto)) {
    c.erro('raiz', 'O esquema precisa ser um objeto: { "titulo": ..., "campos": [...] }.')
    return c.erros
  }
  chavesConhecidas(c, bruto, ['titulo', 'descricao', 'textoEnviar', 'campos', 'validacoes'], 'raiz')
  if (!ehTexto(bruto['titulo'])) c.erro('titulo', '"titulo" é obrigatório e precisa ser um texto.')
  for (const k of ['descricao', 'textoEnviar']) {
    if (bruto[k] !== undefined && typeof bruto[k] !== 'string') c.erro(k, `"${k}" precisa ser um texto.`)
  }
  if (!Array.isArray(bruto['campos']) || bruto['campos'].length === 0) {
    c.erro('campos', '"campos" é obrigatório e precisa ser uma lista com pelo menos um campo.')
    return c.erros
  }
  const campos = bruto['campos'] as unknown[]
  conferirCampos(c, campos, 'campos')
  conferirCruzadas(c, bruto['validacoes'], campos, 'validacoes')

  // Referências só fazem sentido quando a estrutura está certa; antes disso, seriam erro repetido.
  if (c.erros.length === 0) conferirReferencias(c, campos as Campo[], campos as Campo[])
  return c.erros
}

function chavesConhecidas(c: Conferencia, obj: Obj, permitidas: string[], onde: string, nome?: string): void {
  for (const chave of Object.keys(obj)) {
    if (permitidas.includes(chave)) continue
    const s = sugerir(chave, permitidas)
    c.erro(onde, `Propriedade desconhecida "${chave}".${s ? ` Você quis dizer "${s}"?` : ''}`, nome)
  }
}

function conferirCampos(c: Conferencia, campos: unknown[], onde: string): void {
  const vistos = new Set<string>()
  campos.forEach((bruto, i) => {
    const aqui = `${onde}[${i}]`
    if (!ehObjeto(bruto)) return c.erro(aqui, 'Cada campo precisa ser um objeto { "nome", "tipo", "rotulo" }.')
    const nome = typeof bruto['nome'] === 'string' ? bruto['nome'] : undefined
    const onde2 = nome ? `${aqui} "${nome}"` : aqui

    if (!nome) c.erro(aqui, 'Falta "nome" (o nome do campo no valor do formulário).')
    else if (!NOME_VALIDO.test(nome)) c.erro(onde2, `"nome" só pode ter letras, números e _ (sem espaço nem acento): "${nome}".`, nome)
    else if (vistos.has(nome)) c.erro(onde2, `Já existe um campo "${nome}" neste nível.`, nome)
    if (nome) vistos.add(nome)

    if (!ehTexto(bruto['rotulo'])) c.erro(onde2, 'Falta "rotulo" (o texto que aparece pra pessoa).', nome)

    const tipo = bruto['tipo']
    if (typeof tipo !== 'string' || !TIPOS.includes(tipo as TipoCampo)) {
      const s = typeof tipo === 'string' ? sugerir(tipo, TIPOS) : null
      c.erro(onde2, `"tipo" precisa ser um destes: ${TIPOS.join(', ')}.${s ? ` Você quis dizer "${s}"?` : ''}`, nome)
      return
    }
    conferirTipo(c, bruto, tipo as TipoCampo, onde2, nome)
  })
}

function conferirTipo(c: Conferencia, campo: Obj, tipo: TipoCampo, onde: string, nome?: string): void {
  chavesConhecidas(c, campo, CHAVES[tipo], onde, nome)
  const erro = (m: string) => c.erro(onde, m, nome)
  const numeroOpcional = (k: string, inteiro = false) => {
    const v = campo[k]
    if (v === undefined) return
    if (!ehNumero(v) || (inteiro && (!Number.isInteger(v) || v < 0)))
      erro(`"${k}" precisa ser um número${inteiro ? ' inteiro, zero ou mais' : ''}.`)
  }
  const booleano = (k: string) => {
    if (campo[k] !== undefined && typeof campo[k] !== 'boolean') erro(`"${k}" precisa ser true ou false.`)
  }

  for (const k of ['ajuda', 'placeholder', 'autocomplete', 'unidade', 'rotuloItem', 'textoAdicionar']) {
    if (campo[k] !== undefined && typeof campo[k] !== 'string') erro(`"${k}" precisa ser um texto.`)
  }
  booleano('obrigatorio')
  if (campo['visivelSe'] !== undefined) conferirCondicao(c, campo['visivelSe'], `${onde} › visivelSe`, nome)
  if (campo['obrigatorioSe'] !== undefined) conferirCondicao(c, campo['obrigatorioSe'], `${onde} › obrigatorioSe`, nome)
  if (campo['mensagens'] !== undefined) {
    const m = campo['mensagens']
    if (!ehObjeto(m) || Object.values(m).some((x) => typeof x !== 'string'))
      erro('"mensagens" precisa ser um objeto de textos, ex.: { "obrigatorio": "..." }.')
  }

  const inicial = campo['valorInicial']
  if (inicial !== undefined) {
    const esperado = tipo === 'numero' ? 'number' : tipo === 'checkbox' ? 'boolean' : 'string'
    if (typeof inicial !== esperado)
      erro(`"valorInicial" precisa ser ${esperado === 'number' ? 'um número' : esperado === 'boolean' ? 'true ou false' : 'um texto'}.`)
  }

  switch (tipo) {
    case 'texto': {
      numeroOpcional('minimo', true)
      numeroOpcional('maximo', true)
      numeroOpcional('linhas', true)
      booleano('cpf')
      if (ehNumero(campo['minimo']) && ehNumero(campo['maximo']) && campo['minimo'] > campo['maximo'])
        erro('"minimo" é maior que "maximo".')
      const p = campo['padrao']
      if (p !== undefined) {
        if (!ehObjeto(p) || typeof p['regex'] !== 'string' || !ehTexto(p['mensagem'])) {
          erro('"padrao" precisa ser { "regex": "...", "mensagem": "..." }.')
        } else {
          try {
            new RegExp(p['regex'])
          } catch {
            erro(`A regex de "padrao" não é válida: ${p['regex']}`)
          }
        }
      }
      break
    }
    case 'numero':
      numeroOpcional('min')
      numeroOpcional('max')
      numeroOpcional('passo')
      if (ehNumero(campo['min']) && ehNumero(campo['max']) && campo['min'] > campo['max']) erro('"min" é maior que "max".')
      if (campo['calculado'] !== undefined) conferirCalculo(c, campo['calculado'], `${onde} › calculado`, nome)
      break
    case 'data':
      for (const k of ['min', 'max', 'valorInicial']) {
        const v = campo[k]
        if (v !== undefined && (typeof v !== 'string' || !ehDataValida(v)))
          erro(`"${k}" precisa ser uma data AAAA-MM-DD${k === 'valorInicial' ? '' : ' ou "hoje"'}.`)
      }
      break
    case 'select':
    case 'radio': {
      const opcoes = campo['opcoes']
      if (!Array.isArray(opcoes) || opcoes.length === 0) {
        erro('"opcoes" precisa ser uma lista com pelo menos uma opção { "valor", "rotulo" }.')
        break
      }
      const valores = new Set<string>()
      opcoes.forEach((o, i) => {
        if (!ehObjeto(o) || typeof o['valor'] !== 'string' || !ehTexto(o['rotulo'])) {
          c.erro(`${onde} › opcoes[${i}]`, 'Cada opção precisa ser { "valor": "texto", "rotulo": "texto" }.', nome)
        } else if (valores.has(o['valor'])) {
          c.erro(`${onde} › opcoes[${i}]`, `Valor repetido nas opções: "${o['valor']}".`, nome)
        } else valores.add(o['valor'])
      })
      if (typeof inicial === 'string' && inicial !== '' && !valores.has(inicial))
        erro(`"valorInicial" precisa ser o valor de uma das opções.`)
      break
    }
    case 'grupo':
    case 'lista': {
      const filhos = campo['campos']
      if (!Array.isArray(filhos) || filhos.length === 0) {
        erro(`Um campo do tipo ${tipo} precisa de "campos" com pelo menos um campo dentro.`)
        break
      }
      conferirCampos(c, filhos, `${onde} › campos`)
      conferirCruzadas(c, campo['validacoes'], filhos, `${onde} › validacoes`)
      if (tipo === 'lista') {
        numeroOpcional('minItens', true)
        numeroOpcional('maxItens', true)
        numeroOpcional('itensIniciais', true)
        const [min, max] = [campo['minItens'], campo['maxItens']]
        if (ehNumero(min) && ehNumero(max) && min > max) erro('"minItens" é maior que "maxItens".')
      }
      break
    }
  }
}

function conferirCondicao(c: Conferencia, cond: unknown, onde: string, nome?: string): void {
  if (!ehObjeto(cond)) return c.erro(onde, 'A condição precisa ser um objeto, ex.: { "campo": "tipo", "igual": "pj" }.', nome)
  for (const k of ['todas', 'alguma']) {
    if (k in cond) {
      const lista = cond[k]
      if (!Array.isArray(lista) || lista.length === 0) return c.erro(onde, `"${k}" precisa ser uma lista de condições.`, nome)
      lista.forEach((sub, i) => conferirCondicao(c, sub, `${onde} › ${k}[${i}]`, nome))
      return
    }
  }
  if (!ehTexto(cond['campo'])) return c.erro(onde, 'A condição precisa de "campo" (o nome do campo que ela olha).', nome)
  const operadores = Object.keys(cond).filter((k) => k !== 'campo')
  if (operadores.length !== 1 || !CONDICOES.includes(operadores[0])) {
    const s = operadores[0] ? sugerir(operadores[0], CONDICOES) : null
    return c.erro(onde, `Use um operador: ${CONDICOES.join(', ')}.${s ? ` Você quis dizer "${s}"?` : ''}`, nome)
  }
  const op = operadores[0]
  const v = cond[op]
  if (op === 'em' && !Array.isArray(v)) c.erro(onde, '"em" precisa ser uma lista de valores.', nome)
  if ((op === 'maiorQue' || op === 'menorQue') && !ehNumero(v)) c.erro(onde, `"${op}" precisa ser um número.`, nome)
  if (op === 'preenchido' && typeof v !== 'boolean') c.erro(onde, '"preenchido" precisa ser true ou false.', nome)
}

function conferirCalculo(c: Conferencia, calc: unknown, onde: string, nome?: string): void {
  const formato = 'Use um destes: soma, subtrai, multiplica, somaDaLista (com "campo"), contaItens, diasEntre, idade.'
  if (!ehObjeto(calc)) return c.erro(onde, formato, nome)
  const op = Object.keys(calc).find((k) => CALCULOS.includes(k))
  if (!op) return c.erro(onde, formato, nome)
  const v = calc[op]
  const listaDeNomes = (n?: number) => Array.isArray(v) && v.every(ehTexto) && (n === undefined ? v.length > 0 : v.length === n)
  const ok =
    op === 'soma' || op === 'multiplica'
      ? listaDeNomes()
      : op === 'subtrai' || op === 'diasEntre'
        ? listaDeNomes(2)
        : op === 'somaDaLista'
          ? ehTexto(v) && ehTexto(calc['campo'])
          : ehTexto(v)
  if (!ok)
    c.erro(
      onde,
      `Formato errado em "${op}". ${op === 'subtrai' || op === 'diasEntre' ? 'Precisa de uma lista com dois nomes.' : op === 'somaDaLista' ? 'Use { "somaDaLista": "itens", "campo": "valor" }.' : ''}`.trim(),
      nome,
    )
}

function conferirCruzadas(c: Conferencia, regras: unknown, campos: unknown[], onde: string): void {
  if (regras === undefined) return
  if (!Array.isArray(regras)) return c.erro(onde, '"validacoes" precisa ser uma lista.')
  const nomes = new Set(campos.filter(ehObjeto).map((x) => x['nome']))
  regras.forEach((r, i) => {
    const aqui = `${onde}[${i}]`
    if (!ehObjeto(r) || (r['tipo'] !== 'depois' && r['tipo'] !== 'igual')) {
      return c.erro(aqui, 'Validação cruzada precisa de "tipo": "depois" ou "igual".')
    }
    const outro = r['tipo'] === 'depois' ? 'de' : 'a'
    for (const k of ['campo', outro]) {
      if (!ehTexto(r[k])) c.erro(aqui, `Falta "${k}".`)
      else if (!nomes.has(r[k])) c.erro(aqui, `"${k}" aponta pra "${r[k]}", que não existe neste grupo.`)
    }
  })
}

// ---------------------------------------------------------------------------
// Referências: todo nome citado em condição ou cálculo precisa existir
// ---------------------------------------------------------------------------

/** Procura igual ao motor: primeiro no grupo do campo, depois a partir da raiz (com "grupo.campo"). */
function acharCampo(nome: string, escopo: Campo[], raiz: Campo[]): Campo | null {
  const andar = (campos: Campo[]): Campo | null => {
    let atual: Campo[] = campos
    let achado: Campo | null = null
    for (const parte of nome.split('.')) {
      achado = atual.find((c) => c.nome === parte) ?? null
      if (!achado) return null
      atual = achado.tipo === 'grupo' ? achado.campos : []
    }
    return achado
  }
  return andar(escopo) ?? andar(raiz)
}

function conferirReferencias(c: Conferencia, escopo: Campo[], raiz: Campo[]): void {
  for (const campo of escopo) {
    const onde = `"${campo.nome}"`
    const citar = (nomes: string[], regra: string) => {
      for (const n of nomes) {
        if (n === campo.nome) c.erro(onde, `${regra} cita o próprio campo "${n}".`, campo.nome)
        else if (!acharCampo(n, escopo, raiz)) c.erro(onde, `${regra} cita "${n}", que não existe.`, campo.nome)
      }
    }
    if (campo.visivelSe) citar(camposDaCondicao(campo.visivelSe), 'visivelSe')
    if ('obrigatorioSe' in campo && campo.obrigatorioSe) citar(camposDaCondicao(campo.obrigatorioSe), 'obrigatorioSe')
    if (campo.tipo === 'numero' && campo.calculado) {
      const calc = campo.calculado
      citar(camposDoCalculo(calc), 'calculado')
      if ('somaDaLista' in calc || 'contaItens' in calc) {
        const nomeLista = 'somaDaLista' in calc ? calc.somaDaLista : calc.contaItens
        const lista = acharCampo(nomeLista, escopo, raiz)
        if (lista && lista.tipo !== 'lista') c.erro(onde, `"${nomeLista}" não é uma lista.`, campo.nome)
        if (lista?.tipo === 'lista' && 'somaDaLista' in calc && lista.campos.find((f) => f.nome === calc.campo)?.tipo !== 'numero') {
          c.erro(onde, `A lista "${nomeLista}" não tem um campo de número "${calc.campo}".`, campo.nome)
        }
      }
    }
    if (campo.tipo === 'grupo' || campo.tipo === 'lista') conferirReferencias(c, campo.campos, raiz)
  }
}
