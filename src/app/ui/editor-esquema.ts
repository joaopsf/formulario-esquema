import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import type { ErroEsquema, Leitura } from '../motor/ler-esquema'
import type { Campo } from '../motor/tipos'
import { Icone } from './icone'

function contarCampos(campos: Campo[]): number {
  return campos.reduce((n, c) => n + (c.tipo === 'grupo' || c.tipo === 'lista' ? contarCampos(c.campos) : 1), 0)
}

/**
 * Editor do esquema. É um textarea de verdade (desfazer, colar, leitor de tela e celular funcionam de graça),
 * com números de linha ao lado e a lista de erros clicável, que leva o cursor até a linha.
 */
@Component({
  selector: 'app-editor-esquema',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let l = leitura();
    <div class="editor" [class.editor--erro]="!l.ok">
      <div class="editor__barra">
        <label for="editor-texto" class="editor__rotulo">
          <app-icone nome="chaves" />
          Esquema em JSON
        </label>
        <div class="editor__acoes">
          <button type="button" class="botao botao--escuro botao--pequeno" (click)="formatar()" [attr.aria-disabled]="l.ok ? null : 'true'">
            <app-icone nome="formatar" />
            Formatar
          </button>
          <button
            type="button"
            class="botao botao--escuro botao--pequeno"
            (click)="restaurar.emit()"
            [attr.aria-disabled]="alterado() ? null : 'true'"
          >
            <app-icone nome="restaurar" />
            Desfazer edições
          </button>
        </div>
      </div>

      <div class="editor__corpo">
        <div class="editor__linhas" #numeros aria-hidden="true">
          @for (n of numerosDeLinha(); track n) {
            <span [class.editor__linha--erro]="linhasComErro().has(n)">{{ n }}</span>
          }
        </div>
        <textarea
          #area
          id="editor-texto"
          class="editor__texto"
          [value]="texto()"
          (input)="aoDigitar($event)"
          (scroll)="sincronizar()"
          wrap="off"
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          aria-describedby="editor-situacao"
          [attr.aria-invalid]="l.ok ? null : 'true'"
        ></textarea>
      </div>

      <div class="editor__situacao" id="editor-situacao">
        @if (l.ok) {
          <p class="editor__ok">
            <app-icone nome="ok" />
            Esquema válido: {{ totalCampos() }} campos.
          </p>
        } @else {
          <p class="editor__problema">
            <app-icone nome="alerta" />
            {{
              l.sintaxe
                ? 'JSON com erro de sintaxe.'
                : l.erros.length === 1
                  ? 'Um problema no esquema.'
                  : l.erros.length + ' problemas no esquema.'
            }}
            O formulário mostra a última versão que funcionou.
          </p>
          <ul class="editor__erros">
            @for (erro of l.erros; track $index) {
              <li>
                @if (erro.linha) {
                  <button type="button" class="editor__ir" (click)="irPara(erro)">
                    <span class="editor__onde">Linha {{ erro.linha }}{{ erro.coluna ? ', coluna ' + erro.coluna : '' }}</span>
                    @if (erro.onde) {
                      <code>{{ erro.onde }}</code>
                    }
                    {{ erro.mensagem }}
                  </button>
                } @else {
                  <span class="editor__ir">
                    @if (erro.onde) {
                      <code>{{ erro.onde }}</code>
                    }
                    {{ erro.mensagem }}
                  </span>
                }
              </li>
            }
          </ul>
        }
      </div>
      <div class="sr-only" aria-live="polite">{{ anuncio() }}</div>
    </div>
  `,
})
export class EditorEsquema {
  readonly texto = model.required<string>()
  readonly leitura = input.required<Leitura>()
  readonly alterado = input(false)
  readonly restaurar = output()

  private readonly area = viewChild.required<ElementRef<HTMLTextAreaElement>>('area')
  private readonly numeros = viewChild.required<ElementRef<HTMLElement>>('numeros')

  protected readonly numerosDeLinha = computed(() => Array.from({ length: this.texto().split('\n').length }, (_, i) => i + 1))
  protected readonly linhasComErro = computed(() => {
    const l = this.leitura()
    return new Set(l.ok ? [] : l.erros.map((e) => e.linha).filter((n): n is number => n !== undefined))
  })
  protected readonly totalCampos = computed(() => {
    const l = this.leitura()
    return l.ok ? contarCampos(l.esquema.campos) : 0
  })

  /** Anuncia só a virada (ficou inválido / voltou a valer), pra não falar a cada tecla. */
  protected readonly anuncio = signal('')
  private readonly valido = computed(() => this.leitura().ok)

  constructor() {
    let primeira = true
    effect(() => {
      const ok = this.valido()
      if (primeira) {
        primeira = false
        return
      }
      untracked(() => {
        const l = this.leitura()
        this.anuncio.set(ok ? 'Esquema válido de novo.' : `Esquema com erro: ${l.ok ? '' : l.erros[0].mensagem}`)
      })
    })
  }

  protected aoDigitar(evento: Event): void {
    this.texto.set((evento.target as HTMLTextAreaElement).value)
  }

  protected sincronizar(): void {
    this.numeros().nativeElement.scrollTop = this.area().nativeElement.scrollTop
  }

  protected formatar(): void {
    if (!this.leitura().ok) return
    this.texto.set(JSON.stringify(JSON.parse(this.texto()), null, 2))
  }

  /** Leva o cursor pra linha do erro e rola o editor até ela. */
  protected irPara(erro: ErroEsquema): void {
    if (!erro.linha) return
    const area = this.area().nativeElement
    const linhas = this.texto().split('\n')
    let inicio = 0
    for (let i = 0; i < erro.linha - 1 && i < linhas.length; i++) inicio += linhas[i].length + 1
    const fim = inicio + (linhas[erro.linha - 1]?.length ?? 0)
    const pos = Math.min(inicio + Math.max(0, (erro.coluna ?? 1) - 1), fim)
    area.focus()
    area.setSelectionRange(pos, erro.coluna ? pos : fim)
    const altura = parseFloat(getComputedStyle(area).lineHeight) || 20
    area.scrollTop = Math.max(0, (erro.linha - 4) * altura)
    this.sincronizar()
  }
}
