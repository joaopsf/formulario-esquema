import { FormControl, FormGroup } from '@angular/forms'
import { cpfValido, cruzadas, faixaDeData } from './validadores'
import { mensagemDeErro } from './erros'
import type { Campo } from './tipos'

describe('cpfValido', () => {
  it('aceita CPF com dígitos certos, com ou sem pontuação', () => {
    expect(cpfValido('529.982.247-25')).toBe(true)
    expect(cpfValido('52998224725')).toBe(true)
    expect(cpfValido('111.444.777-35')).toBe(true)
  })

  it('recusa dígito verificador errado', () => {
    expect(cpfValido('529.982.247-24')).toBe(false)
    expect(cpfValido('111.444.777-53')).toBe(false)
  })

  it('recusa sequência repetida, que passa na conta mas não existe', () => {
    expect(cpfValido('111.111.111-11')).toBe(false)
    expect(cpfValido('00000000000')).toBe(false)
  })

  it('recusa tamanho errado e lixo no meio', () => {
    expect(cpfValido('5299822472')).toBe(false)
    expect(cpfValido('529.982.247-255')).toBe(false)
    expect(cpfValido('529a982b247c25')).toBe(false)
    expect(cpfValido('')).toBe(false)
  })
})

describe('faixaDeData', () => {
  const hoje = () => new Date(2026, 10, 26)

  it('entende "hoje" pelo relógio recebido', () => {
    const c = new FormControl('2026-11-27', { nonNullable: true, validators: faixaDeData(undefined, 'hoje', hoje) })
    expect(c.errors).toEqual({ max: { exigido: '2026-11-26', data: true } })
    c.setValue('2026-11-26')
    expect(c.errors).toBeNull()
  })

  it('não reclama de vazio (isso é papel do obrigatório)', () => {
    const c = new FormControl('', { nonNullable: true, validators: faixaDeData('2026-01-01', undefined, hoje) })
    expect(c.errors).toBeNull()
  })
})

describe('validação cruzada', () => {
  const campos: Campo[] = [
    { nome: 'inicio', tipo: 'data', rotulo: 'Início' },
    { nome: 'fim', tipo: 'data', rotulo: 'Fim' },
  ]
  const grupo = (inicio: string, fim: string, permiteIgual = false) =>
    new FormGroup(
      { inicio: new FormControl(inicio, { nonNullable: true }), fim: new FormControl(fim, { nonNullable: true }) },
      { validators: cruzadas([{ tipo: 'depois', campo: 'fim', de: 'inicio', permiteIgual }], campos) },
    )

  it('fim antes do início vira erro guardado pro campo "fim"', () => {
    expect(grupo('2026-03-10', '2026-03-01').errors).toEqual({ 'cruzada:fim': 'Fim precisa ser depois de Início.' })
  })

  it('mesmo dia depende de permiteIgual', () => {
    expect(grupo('2026-03-10', '2026-03-10').errors).not.toBeNull()
    expect(grupo('2026-03-10', '2026-03-10', true).errors).toBeNull()
  })

  it('espera os dois estarem preenchidos', () => {
    expect(grupo('2026-03-10', '').errors).toBeNull()
    expect(grupo('', '2026-03-01').errors).toBeNull()
  })

  it('compara datas como datas, não como texto de tamanhos diferentes', () => {
    expect(grupo('2026-12-31', '2027-01-01').errors).toBeNull()
  })

  it('ignora o campo escondido', () => {
    const g = grupo('2026-03-10', '2026-03-01')
    g.controls.inicio.disable()
    expect(g.errors).toBeNull()
  })

  it('"igual" serve pra confirmar e-mail', () => {
    const g = new FormGroup(
      { email: new FormControl('a@b.com', { nonNullable: true }), confirmar: new FormControl('a@b.co', { nonNullable: true }) },
      { validators: cruzadas([{ tipo: 'igual', campo: 'confirmar', a: 'email' }], []) },
    )
    expect(g.errors).toEqual({ 'cruzada:confirmar': 'confirmar não confere com email.' })
    g.controls.confirmar.setValue('a@b.com')
    expect(g.errors).toBeNull()
  })
})

describe('mensagemDeErro', () => {
  it('fala português e respeita a mensagem do esquema', () => {
    const campo: Campo = { nome: 'n', tipo: 'texto', rotulo: 'N', minimo: 3, mensagens: { obrigatorio: 'Diga seu nome.' } }
    expect(mensagemDeErro(campo, { obrigatorio: true })).toBe('Diga seu nome.')
    expect(mensagemDeErro(campo, { minimo: { exigido: 3 } })).toBe('Use pelo menos 3 caracteres.')
  })

  it('mostra o erro mais útil primeiro', () => {
    const campo: Campo = { nome: 'c', tipo: 'texto', rotulo: 'CPF', cpf: true }
    expect(mensagemDeErro(campo, { cpf: true, obrigatorio: true })).toBe('Preencha este campo.')
  })

  it('formata data e número do jeito brasileiro', () => {
    const data: Campo = { nome: 'd', tipo: 'data', rotulo: 'D' }
    expect(mensagemDeErro(data, { max: { exigido: '2026-11-26', data: true } })).toBe('A data não pode ser depois de 26/11/2026.')
    const valor: Campo = { nome: 'v', tipo: 'numero', rotulo: 'V' }
    expect(mensagemDeErro(valor, { max: { exigido: 5000 } })).toBe('O máximo é 5.000.')
  })

  it('checkbox e select têm frase própria pro obrigatório', () => {
    expect(mensagemDeErro({ nome: 'a', tipo: 'checkbox', rotulo: 'A' }, { obrigatorio: true })).toBe('Marque esta opção para continuar.')
    expect(mensagemDeErro({ nome: 's', tipo: 'select', rotulo: 'S', opcoes: [{ valor: 'x', rotulo: 'X' }] }, { obrigatorio: true })).toBe(
      'Escolha uma opção.',
    )
  })
})
