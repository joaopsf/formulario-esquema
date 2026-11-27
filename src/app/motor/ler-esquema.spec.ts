import { EXEMPLOS, comoTexto } from '../exemplos'
import { erroDeSintaxe, lerEsquema, sugerir } from './ler-esquema'

function erros(texto: string) {
  const r = lerEsquema(texto)
  if (r.ok) throw new Error('era pra ter dado erro')
  return r.erros
}

const esquema = (campos: unknown[], extra: object = {}) => JSON.stringify({ titulo: 'T', campos, ...extra }, null, 2)

describe('lerEsquema: sintaxe', () => {
  it('os três exemplos são válidos', () => {
    for (const ex of EXEMPLOS) expect(lerEsquema(comoTexto(ex.esquema)).ok).toBe(true)
  })

  it('vírgula sobrando: aponta linha e coluna e explica', () => {
    const [e] = erros('{\n  "titulo": "T",\n  "campos": [],\n}')
    expect(e.linha).toBe(4)
    expect(e.coluna).toBe(1)
    expect(e.mensagem).toContain('Vírgula sobrando')
  })

  it('vírgula faltando', () => {
    const [e] = erros('{\n  "titulo": "T"\n  "campos": []\n}')
    expect(e.linha).toBe(3)
    expect(e.mensagem).toBe('Falta uma vírgula antes deste ponto.')
  })

  it('aspas simples e nome sem aspas', () => {
    expect(erros("{'titulo': 'T'}")[0].mensagem).toContain('aspas duplas')
    expect(erros('{titulo: "T"}')[0].mensagem).toContain('entre aspas duplas')
  })

  it('JSON cortado no meio', () => {
    const [e] = erros('{\n  "titulo": "T",\n  "campos": [')
    expect(e.mensagem).toContain('terminou antes da hora')
    expect(e.linha).toBe(3)
  })

  it('entende a mensagem do Firefox, que vem com linha e coluna', () => {
    const texto = '{\n  "a": 1\n  "b": 2\n}'
    const e = erroDeSintaxe(
      texto,
      new SyntaxError("JSON.parse: expected ',' or '}' after property value in object at line 3 column 3 of the JSON data"),
    )
    expect([e.linha, e.coluna]).toEqual([3, 3])
    expect(e.mensagem).toBe('Falta uma vírgula antes deste ponto.')
  })

  it('editor vazio', () => {
    expect(erros('   ')[0].mensagem).toContain('vazio')
  })
})

describe('lerEsquema: estrutura', () => {
  it('exige titulo e campos', () => {
    const lista = erros('{}').map((e) => e.mensagem)
    expect(lista).toContain('"titulo" é obrigatório e precisa ser um texto.')
    expect(lista.some((m) => m.startsWith('"campos" é obrigatório'))).toBe(true)
  })

  it('sugere o nome certo pra propriedade com erro de digitação', () => {
    const [e] = erros(esquema([{ nome: 'a', tipo: 'texto', rotulo: 'A', obrigatoro: true }]))
    expect(e.mensagem).toBe('Propriedade desconhecida "obrigatoro". Você quis dizer "obrigatorio"?')
    expect(e.onde).toBe('campos[0] "a"')
    expect(e.linha).toBe(5)
  })

  it('sugere o tipo certo', () => {
    const [e] = erros(esquema([{ nome: 'a', tipo: 'nmero', rotulo: 'A' }]))
    expect(e.mensagem).toContain('Você quis dizer "numero"?')
  })

  it('nome repetido no mesmo nível e nome com espaço', () => {
    const lista = erros(
      esquema([
        { nome: 'a', tipo: 'texto', rotulo: 'A' },
        { nome: 'a', tipo: 'texto', rotulo: 'A2' },
        { nome: 'com espaco', tipo: 'texto', rotulo: 'B' },
      ]),
    ).map((e) => e.mensagem)
    expect(lista).toContain('Já existe um campo "a" neste nível.')
    expect(lista.some((m) => m.includes('sem espaço nem acento'))).toBe(true)
  })

  it('mesmo nome em níveis diferentes pode', () => {
    const r = lerEsquema(
      esquema([
        { nome: 'nome', tipo: 'texto', rotulo: 'A' },
        { nome: 'g', tipo: 'grupo', rotulo: 'G', campos: [{ nome: 'nome', tipo: 'texto', rotulo: 'B' }] },
      ]),
    )
    expect(r.ok).toBe(true)
  })

  it('select sem opções, regex quebrada, mínimo maior que máximo', () => {
    const lista = erros(
      esquema([
        { nome: 's', tipo: 'select', rotulo: 'S', opcoes: [] },
        { nome: 't', tipo: 'texto', rotulo: 'T', padrao: { regex: '([a-z', mensagem: 'x' } },
        { nome: 'n', tipo: 'numero', rotulo: 'N', min: 10, max: 1 },
      ]),
    ).map((e) => e.mensagem)
    expect(lista).toHaveLength(3)
    expect(lista[0]).toContain('"opcoes"')
    expect(lista[1]).toContain('regex')
    expect(lista[2]).toBe('"min" é maior que "max".')
  })

  it('data aceita AAAA-MM-DD ou "hoje" e recusa data que não existe', () => {
    expect(lerEsquema(esquema([{ nome: 'd', tipo: 'data', rotulo: 'D', max: 'hoje', min: '2020-02-29' }])).ok).toBe(true)
    expect(erros(esquema([{ nome: 'd', tipo: 'data', rotulo: 'D', min: '2021-02-29' }]))[0].mensagem).toContain('AAAA-MM-DD')
  })

  it('condição precisa de um operador conhecido', () => {
    const [e] = erros(
      esquema([
        { nome: 'a', tipo: 'texto', rotulo: 'A' },
        { nome: 'b', tipo: 'texto', rotulo: 'B', visivelSe: { campo: 'a', iguall: 'x' } },
      ]),
    )
    expect(e.onde).toBe('campos[1] "b" › visivelSe')
    expect(e.mensagem).toContain('Você quis dizer "igual"?')
  })
})

describe('lerEsquema: referências', () => {
  it('condição que cita campo inexistente', () => {
    const [e] = erros(esquema([{ nome: 'b', tipo: 'texto', rotulo: 'B', visivelSe: { campo: 'fantasma', preenchido: true } }]))
    expect(e.mensagem).toBe('visivelSe cita "fantasma", que não existe.')
  })

  it('aceita caminho com ponto pra campo dentro de grupo', () => {
    const r = lerEsquema(
      esquema([
        { nome: 'end', tipo: 'grupo', rotulo: 'E', campos: [{ nome: 'uf', tipo: 'texto', rotulo: 'UF' }] },
        { nome: 'x', tipo: 'texto', rotulo: 'X', visivelSe: { campo: 'end.uf', igual: 'MG' } },
      ]),
    )
    expect(r.ok).toBe(true)
  })

  it('somaDaLista precisa apontar pra uma lista com aquele campo de número', () => {
    const [e] = erros(
      esquema([
        { nome: 'itens', tipo: 'lista', rotulo: 'I', campos: [{ nome: 'valor', tipo: 'texto', rotulo: 'V' }] },
        { nome: 'total', tipo: 'numero', rotulo: 'T', calculado: { somaDaLista: 'itens', campo: 'valor' } },
      ]),
    )
    expect(e.mensagem).toBe('A lista "itens" não tem um campo de número "valor".')
  })

  it('validação cruzada precisa citar campos do mesmo grupo', () => {
    const [e] = erros(esquema([{ nome: 'a', tipo: 'data', rotulo: 'A' }], { validacoes: [{ tipo: 'depois', campo: 'a', de: 'b' }] }))
    expect(e.mensagem).toBe('"de" aponta pra "b", que não existe neste grupo.')
  })
})

describe('sugerir', () => {
  it('só sugere quando é parecido', () => {
    expect(sugerir('rotlo', ['rotulo', 'nome'])).toBe('rotulo')
    expect(sugerir('banana', ['rotulo', 'nome'])).toBeNull()
  })
})
