import { ComponentFixture, TestBed } from '@angular/core/testing'
import { EXEMPLOS } from '../exemplos'
import type { Esquema } from '../motor/tipos'
import { FormularioVivo } from './formulario-vivo'

const cliente = EXEMPLOS.find((e) => e.id === 'cliente')!.esquema
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function montar(esquema: Esquema) {
  const fixture = TestBed.createComponent(FormularioVivo)
  fixture.componentRef.setInput('esquema', esquema)
  document.body.appendChild(fixture.nativeElement)
  await fixture.whenStable()
  return fixture
}

function el<T extends HTMLElement = HTMLElement>(fixture: ComponentFixture<unknown>, seletor: string): T {
  const achado = (fixture.nativeElement as HTMLElement).querySelector<T>(seletor)
  if (!achado) throw new Error(`não achei ${seletor}`)
  return achado
}

async function digitar(fixture: ComponentFixture<unknown>, seletor: string, valor: string) {
  const input = el<HTMLInputElement>(fixture, seletor)
  input.value = valor
  input.dispatchEvent(new Event('input'))
  input.dispatchEvent(new Event('blur'))
  await fixture.whenStable()
}

async function enviar(fixture: ComponentFixture<unknown>) {
  el(fixture, 'button[type=submit]').click()
  await fixture.whenStable()
}

describe('FormularioVivo', () => {
  afterEach(() => document.body.replaceChildren())

  it('liga cada label ao seu campo e a ajuda pelo aria-describedby', async () => {
    const f = await montar(cliente)
    const cpf = el<HTMLInputElement>(f, '#campo-cpf')
    expect(el<HTMLLabelElement>(f, 'label[for="campo-cpf"]').textContent).toContain('CPF')
    expect(cpf.getAttribute('aria-describedby')).toBe('campo-cpf-ajuda')
    expect(el(f, '#campo-cpf-ajuda').textContent).toContain('000.000.000-00')
    // Grupo vira fieldset com legend, rádio vira radiogroup.
    expect(el(f, 'fieldset.grupo legend').textContent).toContain('Endereço')
    expect(el(f, '[role="radiogroup"] legend').textContent).toContain('Tipo de pessoa')
  })

  it('ao enviar com erro: foco no primeiro, erro ligado por aria-describedby, resumo e anúncio', async () => {
    const f = await montar(cliente)
    await enviar(f)

    expect(document.activeElement?.id).toBe('campo-nome')
    const nome = el<HTMLInputElement>(f, '#campo-nome')
    expect(nome.getAttribute('aria-invalid')).toBe('true')
    expect(nome.getAttribute('aria-describedby')).toContain('campo-nome-erro')
    expect(el(f, '#campo-nome-erro').textContent).toContain('Preencha este campo.')
    expect(el(f, '#campo-nome-erro').getAttribute('aria-live')).toBe('polite')

    const links = [...(f.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('.resumo a')]
    expect(links[0].getAttribute('href')).toBe('#campo-nome')
    expect(links.map((a) => a.getAttribute('href'))).toContain('#campo-endereco-cep')

    await esperar(80)
    await f.whenStable()
    expect(el(f, '[role="status"]').textContent).toMatch(
      /Não deu pra enviar\. \d+ campos precisam de ajuste\. O foco foi para Nome completo\./,
    )
    expect(f.nativeElement.querySelector('.resultado')).toBeNull()
  })

  it('o link do resumo leva o foco até o campo', async () => {
    const f = await montar(cliente)
    await enviar(f)
    const linkCep = el<HTMLAnchorElement>(f, '.resumo a[href="#campo-endereco-cep"]')
    linkCep.click()
    expect(document.activeElement?.id).toBe('campo-endereco-cep')
  })

  it('erro some e o resumo encolhe enquanto a pessoa corrige', async () => {
    const f = await montar(cliente)
    await enviar(f)
    const antes = f.nativeElement.querySelectorAll('.resumo li').length
    await digitar(f, '#campo-nome', 'Maria Souza')
    expect(el<HTMLInputElement>(f, '#campo-nome').getAttribute('aria-invalid')).toBeNull()
    expect(f.nativeElement.querySelectorAll('.resumo li').length).toBe(antes - 1)
  })

  it('trocar o rádio esconde e mostra campos na tela', async () => {
    const f = await montar(cliente)
    expect(f.nativeElement.querySelector('#campo-razaoSocial')).toBeNull()
    el<HTMLInputElement>(f, '#campo-tipoPessoa-1').click()
    await f.whenStable()
    expect(f.nativeElement.querySelector('#campo-cpf')).toBeNull()
    expect(f.nativeElement.querySelector('#campo-razaoSocial')).not.toBeNull()
  })

  it('validação cruzada aparece no campo de destino', async () => {
    const reembolso = EXEMPLOS.find((e) => e.id === 'reembolso')!.esquema
    const f = await montar(reembolso)
    await digitar(f, '#campo-viagem-ida', '2026-03-10')
    await digitar(f, '#campo-viagem-volta', '2026-03-01')
    expect(el(f, '#campo-viagem-volta-erro').textContent).toContain('A volta não pode ser antes da ida.')
    expect(el(f, '#campo-viagem-volta').getAttribute('aria-invalid')).toBe('true')
  })

  it('"Adicionar dependente" cria o item e põe o foco nele; remover devolve o foco ao botão', async () => {
    const f = await montar(cliente)
    el(f, '#campo-dependentes').click()
    await f.whenStable()
    expect(el(f, '.item legend').textContent).toContain('Dependente 1')
    expect(document.activeElement?.id).toBe('campo-dependentes-0-nome')

    el(f, '.item__remover').click()
    await f.whenStable()
    expect(f.nativeElement.querySelector('.item')).toBeNull()
    expect(document.activeElement?.id).toBe('campo-dependentes')
  })

  it('enviar válido mostra o resultado numa caixa própria, com o foco nela', async () => {
    const simples: Esquema = {
      titulo: 'Contato',
      campos: [
        { nome: 'nome', tipo: 'texto', rotulo: 'Nome', obrigatorio: true },
        { nome: 'idade', tipo: 'numero', rotulo: 'Idade', visivelSe: { campo: 'nome', igual: 'nunca' } },
      ],
    }
    const f = await montar(simples)
    await digitar(f, '#campo-nome', 'Ana')
    await enviar(f)
    const caixa = el(f, '.resultado')
    expect(document.activeElement).toBe(caixa)
    expect(el(f, '.resultado__json').textContent).toBe(JSON.stringify({ nome: 'Ana' }, null, 2))
  })

  it('trocar o esquema mantém o que foi digitado', async () => {
    const f = await montar(cliente)
    await digitar(f, '#campo-nome', 'Maria Souza')
    f.componentRef.setInput('esquema', {
      ...cliente,
      campos: cliente.campos.map((c) => (c.nome === 'nome' ? { ...c, rotulo: 'Seu nome' } : c)),
    })
    await f.whenStable()
    expect(el(f, 'label[for="campo-nome"]').textContent).toContain('Seu nome')
    expect(el<HTMLInputElement>(f, '#campo-nome').value).toBe('Maria Souza')
  })
})
