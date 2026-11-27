import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, input } from '@angular/core'
import { FormControl, ReactiveFormsModule } from '@angular/forms'
import { novoItem } from '../motor/construir'
import { avaliar } from '../motor/condicoes'
import { erroCruzado, mensagemDeErro } from '../motor/erros'
import { idDoCampo, type Caminho, type Campo, type Grupo, type Lista, type Opcao } from '../motor/tipos'
import { EstadoFormulario } from './estado-formulario'
import { Icone } from './icone'

type ControleDeTela = FormControl<string | number | boolean | null>

const TIPO_INPUT: Partial<Record<Campo['tipo'], string>> = { texto: 'text', email: 'email', numero: 'number', data: 'date' }

/** Caminho até o primeiro campo focável (pra mandar o foco pra dentro de um item novo). */
function primeiroCampo(campos: Campo[]): string[] {
  const [c] = campos
  if (!c) return []
  return c.tipo === 'grupo' ? [c.nome, ...primeiroCampo(c.campos)] : [c.nome]
}

/**
 * Um campo do esquema. Grupo e lista desenham os filhos com este mesmo componente (recursivo).
 * O id de cada campo sai do caminho no form (campo-dependentes-0-nome), o que liga label, ajuda, erro e foco.
 */
@Component({
  selector: 'app-campo',
  imports: [ReactiveFormsModule, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campo.html',
})
export class CampoDoFormulario {
  readonly campo = input.required<Campo>()
  readonly grupo = input.required<Grupo>()
  /** Caminho do grupo onde o campo mora. */
  readonly base = input<Caminho>([])

  protected readonly estado = inject(EstadoFormulario)
  private readonly injector = inject(Injector)

  protected readonly caminho = computed(() => [...this.base(), this.campo().nome])
  protected readonly id = computed(() => idDoCampo(this.caminho()))
  protected readonly tipoInput = computed(() => TIPO_INPUT[this.campo().tipo] ?? 'text')
  protected readonly opcoes = computed<Opcao[]>(() => {
    const c = this.campo()
    return c.tipo === 'select' || c.tipo === 'radio' ? c.opcoes : []
  })
  protected readonly calculado = computed(() => {
    const c = this.campo()
    return c.tipo === 'numero' && !!c.calculado
  })
  protected readonly numero = computed(() => {
    const c = this.campo()
    return c.tipo === 'numero' ? { min: c.min, max: c.max, passo: c.passo ?? 'any', unidade: c.unidade } : null
  })
  protected readonly texto = computed(() => {
    const c = this.campo()
    if (c.tipo === 'texto') return { linhas: c.linhas, placeholder: c.placeholder, autocomplete: c.autocomplete, maximo: c.maximo }
    if (c.tipo === 'email')
      return { linhas: undefined, placeholder: c.placeholder, autocomplete: c.autocomplete ?? 'email', maximo: undefined }
    if (c.tipo === 'numero') return { linhas: undefined, placeholder: c.placeholder, autocomplete: 'off', maximo: undefined }
    return { linhas: undefined, placeholder: undefined, autocomplete: undefined, maximo: undefined }
  })
  protected readonly data = computed(() => {
    const c = this.campo()
    return c.tipo === 'data' ? { min: c.min === 'hoje' ? undefined : c.min, max: c.max === 'hoje' ? undefined : c.max } : null
  })
  protected readonly filhos = computed<Campo[]>(() => {
    const c = this.campo()
    return c.tipo === 'grupo' || c.tipo === 'lista' ? c.campos : []
  })
  protected readonly lista = computed(() => {
    const c = this.campo()
    if (c.tipo !== 'lista') return null
    return {
      item: c.rotuloItem ?? 'Item',
      adicionar: c.textoAdicionar ?? `Adicionar ${(c.rotuloItem ?? 'item').toLowerCase()}`,
      max: c.maxItens ?? null,
    }
  })

  protected caminhoDoItem(indice: number): Caminho {
    return [...this.caminho(), indice]
  }

  // ---- estado lido a cada rodada de regras (ver EstadoFormulario.versao) ----

  protected controle() {
    return this.grupo().controls[this.campo().nome]
  }

  protected ctrl(): ControleDeTela {
    return this.controle() as unknown as ControleDeTela
  }

  protected ctrlGrupo(): Grupo {
    return this.controle() as Grupo
  }

  protected ctrlLista(): Lista {
    return this.controle() as Lista
  }

  protected visivel(): boolean {
    this.estado.versao()
    return !!this.controle()?.enabled
  }

  protected obrigatorio(): boolean {
    this.estado.versao()
    const c = this.campo()
    if (c.tipo === 'grupo' || c.tipo === 'lista') return false
    return !!c.obrigatorio || (!!c.obrigatorioSe && avaliar(c.obrigatorioSe, this.grupo()))
  }

  /** Erro só aparece depois que a pessoa passou pelo campo ou tentou enviar. Não grita enquanto ela digita a primeira vez. */
  protected erro(): string | null {
    this.estado.versao()
    const c = this.controle()
    if (!c || c.disabled || !(c.touched || this.estado.enviado())) return null
    return mensagemDeErro(this.campo(), c.errors) ?? erroCruzado(this.grupo(), this.campo().nome)
  }

  protected descritoPor(): string | null {
    const ids: string[] = []
    if (this.campo().ajuda) ids.push(this.id() + '-ajuda')
    if (this.calculado()) ids.push(this.id() + '-calc')
    if (this.erro()) ids.push(this.id() + '-erro')
    return ids.length ? ids.join(' ') : null
  }

  // ---- lista repetível ----

  protected podeAdicionar(): boolean {
    this.estado.versao()
    return this.ctrlLista().length < (this.lista()?.max ?? Infinity)
  }

  protected adicionar(): void {
    const c = this.campo()
    if (c.tipo !== 'lista' || !this.podeAdicionar()) return
    const lista = this.ctrlLista()
    lista.push(novoItem(c))
    const n = lista.length
    this.estado.anunciar(`${this.lista()!.item} ${n} adicionado.`)
    const alvo = idDoCampo([...this.caminho(), n - 1, ...primeiroCampo(c.campos)])
    afterNextRender(() => document.getElementById(alvo)?.focus(), { injector: this.injector })
  }

  protected remover(indice: number): void {
    const lista = this.ctrlLista()
    lista.removeAt(indice)
    lista.markAsTouched()
    this.estado.anunciar(`${this.lista()!.item} ${indice + 1} removido.`)
    // O botão clicado sumiu: o foco vai pro "Adicionar", em vez de cair no começo da página.
    afterNextRender(() => document.getElementById(this.id())?.focus(), { injector: this.injector })
  }
}
