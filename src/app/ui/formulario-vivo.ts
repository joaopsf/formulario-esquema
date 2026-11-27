import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { ReactiveFormsModule } from '@angular/forms'
import { aplicarRegras, construirFormulario, restaurarValores } from '../motor/construir'
import { listarErros, type ErroDeCampo } from '../motor/erros'
import { idDoCampo, type Esquema, type Grupo } from '../motor/tipos'
import { CampoDoFormulario } from './campo'
import { EstadoFormulario } from './estado-formulario'
import { Icone } from './icone'

export interface EstadoDoValor {
  valor: unknown
  valido: boolean
  erros: number
}

interface Envio {
  valor: unknown
  quando: Date
}

/** Recebe um esquema já conferido e desenha o formulário. Trocar o esquema remonta o form sem perder o que foi digitado. */
@Component({
  selector: 'app-formulario-vivo',
  imports: [ReactiveFormsModule, CampoDoFormulario, Icone],
  providers: [EstadoFormulario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-vivo.html',
})
export class FormularioVivo {
  readonly esquema = input.required<Esquema>()
  /** Muda quando é outro formulário (outro exemplo): aí não faz sentido carregar valores do anterior. */
  readonly chave = input('')
  readonly mudou = output<EstadoDoValor>()

  protected readonly estado = inject(EstadoFormulario)
  private readonly injector = inject(Injector)
  private readonly caixaResultado = viewChild<ElementRef<HTMLElement>>('caixaResultado')

  private readonly fonte = computed(() => ({ esquema: this.esquema(), chave: this.chave() }))

  /** O FormGroup do esquema atual. linkedSignal dá acesso ao form anterior pra copiar os valores. */
  protected readonly form = linkedSignal<{ esquema: Esquema; chave: string }, Grupo>({
    source: this.fonte,
    computation: ({ esquema, chave }, anterior) => {
      const form = construirFormulario(esquema)
      if (anterior && anterior.source.chave === chave) restaurarValores(form, esquema, anterior.value.getRawValue())
      return form
    },
  })

  protected readonly erros = signal<ErroDeCampo[]>([])
  protected readonly resultado = signal<Envio | null>(null)
  protected readonly textoEnviar = computed(() => this.esquema().textoEnviar ?? 'Enviar')
  private chaveAtual: string | null = null

  constructor() {
    effect((aoLimpar) => {
      const form = this.form()
      untracked(() => {
        const esquema = this.esquema()
        if (this.chaveAtual !== this.chave()) {
          this.chaveAtual = this.chave()
          this.estado.enviado.set(false)
          this.resultado.set(null)
        }
        this.publicar(form, esquema)
        this.estado.avisar()
        const assinatura = form.valueChanges.subscribe(() => {
          aplicarRegras(form, esquema)
          this.publicar(form, esquema)
          this.estado.avisar()
        })
        aoLimpar(() => assinatura.unsubscribe())
      })
    })
  }

  private publicar(form: Grupo, esquema: Esquema): void {
    const erros = listarErros(form, esquema.campos)
    this.erros.set(erros)
    this.mudou.emit({ valor: form.value, valido: erros.length === 0, erros: erros.length })
  }

  protected idDe(erro: ErroDeCampo): string {
    return idDoCampo(erro.caminho)
  }

  protected enviar(): void {
    const form = this.form()
    form.markAllAsTouched()
    this.estado.enviado.set(true)
    this.estado.avisar()
    const erros = this.erros()

    if (erros.length) {
      this.resultado.set(null)
      const [primeiro] = erros
      const quantos = erros.length === 1 ? 'Um campo precisa' : `${erros.length} campos precisam`
      this.estado.anunciar(`Não deu pra enviar. ${quantos} de ajuste. O foco foi para ${primeiro.rotulo}.`)
      afterNextRender(() => this.focar(primeiro), { injector: this.injector })
      return
    }

    this.resultado.set({ valor: form.value, quando: new Date() })
    this.estado.anunciar('Formulário enviado. O resultado está logo abaixo.')
    afterNextRender(() => this.caixaResultado()?.nativeElement.focus(), { injector: this.injector })
  }

  protected focar(erro: ErroDeCampo, evento?: Event): void {
    evento?.preventDefault()
    const alvo = document.getElementById(this.idDe(erro))
    alvo?.focus()
    alvo?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }

  protected limpar(): void {
    this.form.set(construirFormulario(this.esquema()))
    this.estado.enviado.set(false)
    this.resultado.set(null)
    this.estado.anunciar('Formulário limpo.')
  }

  protected json(valor: unknown): string {
    return JSON.stringify(valor, null, 2)
  }

  protected hora(data: Date): string {
    return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }
}
