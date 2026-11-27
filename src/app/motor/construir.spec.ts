import { FormArray, FormControl, FormGroup } from '@angular/forms'
import { EXEMPLOS } from '../exemplos'
import { aplicarRegras, construirControle, construirFormulario, novoItem, restaurarValores } from './construir'
import { listarErros } from './erros'
import type { CampoLista, ControleNumero, ControleTexto, Esquema, Grupo, Lista } from './tipos'

const hoje = () => new Date(2026, 10, 26)

/** Simula a tela: muda um valor e roda as regras, como o componente faz no valueChanges. */
function digitar(form: Grupo, esquema: Esquema, caminho: string, valor: unknown) {
  form.get(caminho)!.setValue(valor)
  aplicarRegras(form, esquema, hoje)
}

const exemplo = (id: string) => EXEMPLOS.find((e) => e.id === id)!.esquema

describe('esquema vira FormGroup', () => {
  it('cria um controle do tipo certo pra cada campo', () => {
    const form = construirFormulario(exemplo('cliente'), hoje)
    expect(form.get('nome')).toBeInstanceOf(FormControl)
    expect(form.get('endereco')).toBeInstanceOf(FormGroup)
    expect(form.get('endereco.cep')).toBeInstanceOf(FormControl)
    expect(form.get('dependentes')).toBeInstanceOf(FormArray)
    expect(form.get('aceite')!.value).toBe(false)
    expect(form.get('idade')!.value).toBeNull()
    expect(form.get('tipoPessoa')!.value).toBe('pf')
  })

  it('o tipo do controle sai do tipo do campo', () => {
    // Checado pelo compilador: se ControleDe mudar, isto para de compilar.
    const texto: ControleTexto = construirControle({ nome: 'a', tipo: 'texto', rotulo: 'A' })
    const numero: ControleNumero = construirControle({ nome: 'b', tipo: 'numero', rotulo: 'B', valorInicial: 2 })
    const lista: Lista = construirControle({
      nome: 'c',
      tipo: 'lista',
      rotulo: 'C',
      itensIniciais: 2,
      campos: [{ nome: 'x', tipo: 'texto', rotulo: 'X' }],
    })
    expect(texto.value).toBe('')
    expect(numero.value).toBe(2)
    expect(lista.length).toBe(2)
  })

  it('obrigatório, mínimo, padrão e CPF viram validadores', () => {
    const form = construirFormulario(exemplo('cliente'), hoje)
    expect(form.get('nome')!.errors).toEqual({ obrigatorio: true })
    digitar(form, exemplo('cliente'), 'nome', 'Jo')
    expect(form.get('nome')!.errors).toEqual({ minimo: { exigido: 3, atual: 2 } })
    digitar(form, exemplo('cliente'), 'cpf', '123.456.789-00')
    expect(form.get('cpf')!.errors).toEqual({ cpf: true })
    digitar(form, exemplo('cliente'), 'endereco.cep', '3014')
    expect(form.get('endereco.cep')!.errors).toEqual({ padrao: true })
  })

  it('checkbox obrigatório só passa marcado', () => {
    const form = construirFormulario(exemplo('cliente'), hoje)
    expect(form.get('aceite')!.errors).toEqual({ obrigatorio: true })
    form.get('aceite')!.setValue(true)
    expect(form.get('aceite')!.errors).toBeNull()
  })
})

describe('campos condicionais', () => {
  it('visivelSe esconde o campo, tira do valor e para de validar', () => {
    const e = exemplo('cliente')
    const form = construirFormulario(e, hoje)
    expect(form.get('cpf')!.enabled).toBe(true)
    expect(form.get('razaoSocial')!.enabled).toBe(false)
    expect(form.value).not.toHaveProperty('razaoSocial')

    digitar(form, e, 'tipoPessoa', 'pj')
    expect(form.get('cpf')!.enabled).toBe(false)
    expect(form.get('dependentes')!.enabled).toBe(false)
    expect(form.get('razaoSocial')!.enabled).toBe(true)
    expect(form.value).not.toHaveProperty('cpf')
    expect(form.get('razaoSocial')!.errors).toEqual({ obrigatorio: true })
  })

  it('o que foi digitado volta quando o campo reaparece', () => {
    const e = exemplo('cliente')
    const form = construirFormulario(e, hoje)
    digitar(form, e, 'nome', 'Maria Souza')
    digitar(form, e, 'tipoPessoa', 'pj')
    digitar(form, e, 'tipoPessoa', 'pf')
    expect(form.value['nome']).toBe('Maria Souza')
  })

  it('obrigatorioSe liga e desliga conforme outro campo', () => {
    const e = exemplo('cliente')
    const form = construirFormulario(e, hoje)
    expect(form.get('celular')!.errors).toBeNull()
    digitar(form, e, 'contato', 'whatsapp')
    expect(form.get('celular')!.errors).toEqual({ obrigatorio: true })
    digitar(form, e, 'contato', 'email')
    expect(form.get('celular')!.errors).toBeNull()
  })

  it('dentro de um item da lista, o nome é procurado primeiro no próprio item', () => {
    const e = exemplo('cliente')
    const form = construirFormulario(e, hoje)
    const lista = form.get('dependentes') as Lista
    lista.push(novoItem(e.campos.find((c) => c.nome === 'dependentes') as CampoLista, hoje))
    aplicarRegras(form, e, hoje)
    // A pessoa tem 40 anos, mas o CPF do dependente olha a idade DO dependente.
    digitar(form, e, 'nascimento', '1986-01-10')
    digitar(form, e, 'dependentes.0.nascimento', '2020-05-01')
    expect(form.get('dependentes.0.idade')!.value).toBe(6)
    expect(form.get('dependentes.0.cpf')!.errors).toBeNull()
    digitar(form, e, 'dependentes.0.nascimento', '2000-05-01')
    expect(form.get('dependentes.0.cpf')!.errors).toEqual({ obrigatorio: true })
  })

  it('aceita condição composta com todas/alguma', () => {
    const e = exemplo('curso')
    const form = construirFormulario(e, hoje)
    digitar(form, e, 'acessibilidade', true)
    expect(form.get('qualRecurso')!.enabled).toBe(false)
    digitar(form, e, 'modalidade', 'online')
    expect(form.get('qualRecurso')!.enabled).toBe(true)
  })

  it('cadeia de dependências resolve na mesma rodada', () => {
    const e: Esquema = {
      titulo: 'Cadeia',
      campos: [
        { nome: 'a', tipo: 'checkbox', rotulo: 'A' },
        { nome: 'c', tipo: 'texto', rotulo: 'C', visivelSe: { campo: 'b', preenchido: true } },
        { nome: 'b', tipo: 'numero', rotulo: 'B', calculado: { soma: ['n'] }, visivelSe: { campo: 'a', igual: true } },
        { nome: 'n', tipo: 'numero', rotulo: 'N', valorInicial: 1 },
      ],
    }
    const form = construirFormulario(e, hoje)
    expect(form.get('c')!.enabled).toBe(false)
    digitar(form, e, 'a', true)
    expect(form.get('b')!.value).toBe(1)
    expect(form.get('c')!.enabled).toBe(true)
  })
})

describe('valores calculados', () => {
  it('idade pelo nascimento, com aniversário ainda por vir no ano', () => {
    const e = exemplo('cliente')
    const form = construirFormulario(e, hoje)
    digitar(form, e, 'nascimento', '1990-11-26')
    expect(form.value['idade']).toBe(36)
    digitar(form, e, 'nascimento', '1990-11-27')
    expect(form.value['idade']).toBe(35)
  })

  it('soma da lista, sem ruído de ponto flutuante, e subtração', () => {
    const e = exemplo('reembolso')
    const form = construirFormulario(e, hoje)
    const campoLista = e.campos.find((c) => c.nome === 'despesas') as CampoLista
    const lista = form.get('despesas') as Lista
    expect(lista.length).toBe(1)
    lista.push(novoItem(campoLista, hoje))
    digitar(form, e, 'despesas.0.valor', 0.1)
    digitar(form, e, 'despesas.1.valor', 0.2)
    expect(form.value['total']).toBe(0.3)

    digitar(form, e, 'adiantamento', true)
    digitar(form, e, 'valorAdiantamento', 0.25)
    expect(form.value['aReceber']).toBe(0.05)

    lista.removeAt(1)
    aplicarRegras(form, e, hoje)
    expect(form.value['total']).toBe(0.1)
  })

  it('cálculo que lê campo escondido trata como vazio', () => {
    const e = exemplo('reembolso')
    const form = construirFormulario(e, hoje)
    digitar(form, e, 'despesas.0.valor', 100)
    digitar(form, e, 'adiantamento', true)
    digitar(form, e, 'valorAdiantamento', 40)
    expect(form.value['aReceber']).toBe(60)
    digitar(form, e, 'adiantamento', false)
    expect(form.value['aReceber']).toBe(100)
  })

  it('valor calculado alimenta obrigatorioSe', () => {
    const e = exemplo('reembolso')
    const form = construirFormulario(e, hoje)
    digitar(form, e, 'despesas.0.valor', 2500)
    expect(form.get('justificativa')!.errors).toEqual({ obrigatorio: true })
  })

  it('dias entre duas datas, e a validação cruzada do grupo', () => {
    const e = exemplo('reembolso')
    const form = construirFormulario(e, hoje)
    digitar(form, e, 'viagem.ida', '2026-03-10')
    digitar(form, e, 'viagem.volta', '2026-03-13')
    expect(form.get('viagem.noites')!.value).toBe(3)
    expect(form.get('viagem')!.errors).toBeNull()
    digitar(form, e, 'viagem.volta', '2026-03-08')
    expect(form.get('viagem')!.errors).toEqual({ 'cruzada:volta': 'A volta não pode ser antes da ida.' })
  })
})

describe('lista repetível', () => {
  it('respeita mínimo e máximo de itens', () => {
    const e = exemplo('reembolso')
    const form = construirFormulario(e, hoje)
    const lista = form.get('despesas') as Lista
    lista.removeAt(0)
    expect(lista.errors).toEqual({ minItens: { exigido: 1 } })
  })
})

describe('listarErros', () => {
  it('lista na ordem da tela, com caminho pro foco e rótulo do item', () => {
    const e = exemplo('reembolso')
    const form = construirFormulario(e, hoje)
    digitar(form, e, 'colaborador', 'Ana')
    digitar(form, e, 'matricula', '123456')
    digitar(form, e, 'centroCusto', 'ti')
    digitar(form, e, 'viagem.destino', 'Recife')
    digitar(form, e, 'viagem.ida', '2026-03-10')
    digitar(form, e, 'viagem.volta', '2026-03-01')
    digitar(form, e, 'despesas.0.categoria', 'outro')

    const erros = listarErros(form, e.campos)
    expect(erros.map((x) => x.caminho.join('.'))).toEqual(['viagem.volta', 'despesas.0.qual', 'despesas.0.valor', 'declaracao'])
    expect(erros[0].mensagem).toBe('A volta não pode ser antes da ida.')
    expect(erros[1].rotulo).toBe('Despesa 1: Qual despesa?')
  })

  it('campo escondido não entra', () => {
    const e = exemplo('cliente')
    const form = construirFormulario(e, hoje)
    expect(listarErros(form, e.campos).some((x) => x.caminho[0] === 'razaoSocial')).toBe(false)
  })
})

describe('editar o esquema não apaga o que foi digitado', () => {
  it('passa os valores pros campos que continuam, inclusive itens de lista', () => {
    const e = exemplo('cliente')
    const antigo = construirFormulario(e, hoje)
    const lista = antigo.get('dependentes') as Lista
    lista.push(novoItem(e.campos.find((c) => c.nome === 'dependentes') as CampoLista, hoje))
    digitar(antigo, e, 'nome', 'Maria Souza')
    digitar(antigo, e, 'dependentes.0.nome', 'Pedro')

    // Mesmo esquema com o nome agora opcional e um campo novo.
    const novoEsquema: Esquema = {
      ...e,
      campos: [
        ...e.campos.map((c) => (c.nome === 'nome' ? { ...c, obrigatorio: false } : c)),
        { nome: 'apelido', tipo: 'texto', rotulo: 'Apelido' },
      ],
    }
    const novo = construirFormulario(novoEsquema, hoje)
    restaurarValores(novo, novoEsquema, antigo.getRawValue(), hoje)

    expect(novo.value['nome']).toBe('Maria Souza')
    expect((novo.get('dependentes') as Lista).length).toBe(1)
    expect(novo.get('dependentes.0.nome')!.value).toBe('Pedro')
    expect(novo.value['apelido']).toBe('')
  })

  it('não joga texto num campo que virou número', () => {
    const numero: Esquema = { titulo: 'T', campos: [{ nome: 'x', tipo: 'numero', rotulo: 'X' }] }
    const novo = construirFormulario(numero, hoje)
    restaurarValores(novo, numero, { x: 'abc' }, hoje)
    expect(novo.value['x']).toBeNull()
  })
})
