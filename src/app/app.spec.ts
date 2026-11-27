import { TestBed } from '@angular/core/testing'
import { App, CHAVE_GUIA } from './app'

async function montar() {
  const fixture = TestBed.createComponent(App)
  document.body.appendChild(fixture.nativeElement)
  await fixture.whenStable()
  return fixture
}

const area = (raiz: HTMLElement) => raiz.querySelector<HTMLTextAreaElement>('#editor-texto')!

describe('App', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => document.body.replaceChildren())

  it('guia abre na primeira visita, fecha pelo Entendi e volta pelo "Como testar"', async () => {
    const f = await montar()
    const raiz = f.nativeElement as HTMLElement
    expect(raiz.querySelector('.guia h2')?.textContent).toBe('Teste em 1 minuto')

    raiz.querySelector<HTMLButtonElement>('.guia .botao--primario')!.click()
    await f.whenStable()
    expect(raiz.querySelector('.guia')).toBeNull()
    expect(localStorage.getItem(CHAVE_GUIA)).toBe('1')

    const comoTestar = [...raiz.querySelectorAll('button')].find((b) => b.textContent?.includes('Como testar'))!
    comoTestar.click()
    await f.whenStable()
    expect(raiz.querySelector('.guia')).not.toBeNull()
  })

  it('editar o JSON muda o formulário na hora', async () => {
    const f = await montar()
    const raiz = f.nativeElement as HTMLElement
    const t = area(raiz)
    t.value = t.value.replace('"Nome completo"', '"Como você se chama?"')
    t.dispatchEvent(new Event('input'))
    await f.whenStable()
    expect(raiz.querySelector('label[for="campo-nome"]')?.textContent).toContain('Como você se chama?')
  })

  it('JSON quebrado mostra linha e coluna e mantém o último formulário que funcionou', async () => {
    const f = await montar()
    const raiz = f.nativeElement as HTMLElement
    const t = area(raiz)
    t.value = t.value.replace('"titulo": "Cadastro de cliente",', '"titulo": "Cadastro de cliente"')
    t.dispatchEvent(new Event('input'))
    await f.whenStable()

    expect(raiz.querySelector('.editor__onde')?.textContent).toBe('Linha 3, coluna 3')
    expect(raiz.querySelector('.editor__erros')?.textContent).toContain('Falta uma vírgula')
    expect(t.getAttribute('aria-invalid')).toBe('true')
    expect(raiz.querySelector('.aviso')).not.toBeNull()
    expect(raiz.querySelector('.folha__titulo')?.textContent).toBe('Cadastro de cliente')
  })

  it('trocar de exemplo e voltar preserva a edição de cada um', async () => {
    const f = await montar()
    const raiz = f.nativeElement as HTMLElement
    const t = area(raiz)
    t.value = t.value.replace('"Cadastrar"', '"Salvar cliente"')
    t.dispatchEvent(new Event('input'))
    await f.whenStable()

    const botao = (nome: string) =>
      [...raiz.querySelectorAll<HTMLButtonElement>('.exemplos__botao')].find((b) => b.textContent?.includes(nome))!
    botao('Pedido de reembolso').click()
    await f.whenStable()
    expect(raiz.querySelector('.folha__titulo')?.textContent).toBe('Pedido de reembolso')
    expect(botao('Pedido de reembolso').getAttribute('aria-pressed')).toBe('true')

    botao('Cadastro de cliente').click()
    await f.whenStable()
    expect(raiz.querySelector('button[type=submit]')?.textContent).toContain('Salvar cliente')
  })
})
