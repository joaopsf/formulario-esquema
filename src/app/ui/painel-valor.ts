import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core'
import { Icone } from './icone'

type TipoToken = 'chave' | 'texto' | 'numero' | 'literal' | 'sinal'
interface Token {
  tipo: TipoToken
  texto: string
}

/** Colore o JSON sem biblioteca: o texto já vem do JSON.stringify, então dá pra confiar no formato. */
export function tokens(json: string): Token[] {
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:\s]+)/g
  const saida: Token[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(json))) {
    if (m[1] && m[2]) saida.push({ tipo: 'chave', texto: m[1] }, { tipo: 'sinal', texto: m[2] })
    else if (m[1]) saida.push({ tipo: 'texto', texto: m[1] })
    else if (m[3]) saida.push({ tipo: 'numero', texto: m[3] })
    else if (m[4]) saida.push({ tipo: 'literal', texto: m[4] })
    else saida.push({ tipo: 'sinal', texto: m[0] })
  }
  return saida
}

@Component({
  selector: 'app-painel-valor',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="valor">
      <div class="valor__barra">
        <h2 class="valor__titulo" id="valor-titulo">
          <app-icone nome="codigo" />
          Valor do formulário
        </h2>
        <span class="selo" [class.selo--ok]="valido()" [class.selo--erro]="!valido()">
          {{ valido() ? 'válido' : erros() === 1 ? '1 erro' : erros() + ' erros' }}
        </span>
        <button type="button" class="botao botao--escuro botao--pequeno" (click)="copiar()">
          <app-icone [nome]="copiado() ? 'ok' : 'copiar'" />
          <span aria-live="polite">{{ copiado() ? 'Copiado' : 'Copiar' }}</span>
        </button>
      </div>
      <pre
        class="valor__json"
        tabindex="0"
        aria-labelledby="valor-titulo"
      ><code>@for (t of partes(); track $index) {<span [class]="'json-' + t.tipo">{{ t.texto }}</span>}</code></pre>
      <p class="valor__nota">Atualiza a cada tecla. Campo escondido sai do valor; campo calculado entra.</p>
    </div>
  `,
})
export class PainelValor {
  readonly valor = input<unknown>({})
  readonly valido = input(false)
  readonly erros = input(0)

  protected readonly texto = computed(() => JSON.stringify(this.valor(), null, 2) ?? '')
  protected readonly partes = computed(() => tokens(this.texto()))
  protected readonly copiado = signal(false)

  protected async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.texto())
      this.copiado.set(true)
      setTimeout(() => this.copiado.set(false), 1800)
    } catch {
      // Sem permissão de área de transferência (http, iframe): o texto continua ali pra selecionar.
    }
  }
}
