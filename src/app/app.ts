import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, linkedSignal, signal } from '@angular/core'
import { comoTexto, EXEMPLOS } from './exemplos'
import { lerEsquema, type Leitura } from './motor/ler-esquema'
import type { Esquema } from './motor/tipos'
import { EditorEsquema } from './ui/editor-esquema'
import { FormularioVivo, type EstadoDoValor } from './ui/formulario-vivo'
import { GuiaRapido } from './ui/guia-rapido'
import { Icone, type NomeIcone } from './ui/icone'
import { PainelValor } from './ui/painel-valor'

// O guia aparece na primeira visita; depois de fechado, só volta pelo botão "Como testar".
export const CHAVE_GUIA = 'formulario-esquema:guia-fechado'

type Aba = 'esquema' | 'formulario' | 'valor'
const ABAS: { id: Aba; rotulo: string; icone: NomeIcone }[] = [
  { id: 'esquema', rotulo: 'Esquema', icone: 'chaves' },
  { id: 'formulario', rotulo: 'Formulário', icone: 'formulario' },
  { id: 'valor', rotulo: 'Valor', icone: 'codigo' },
]

function lerGuia(): boolean {
  try {
    return localStorage.getItem(CHAVE_GUIA) !== '1'
  } catch {
    return true
  }
}

@Component({
  selector: 'app-root',
  imports: [EditorEsquema, FormularioVivo, GuiaRapido, Icone, PainelValor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
})
export class App {
  protected readonly exemplos = EXEMPLOS
  protected readonly abas = ABAS

  protected readonly exemploId = signal(EXEMPLOS[0].id)
  /** Cada exemplo guarda a própria edição: trocar de exemplo e voltar não perde nada. */
  private readonly textos = signal<Record<string, string>>(Object.fromEntries(EXEMPLOS.map((e) => [e.id, comoTexto(e.esquema)])))

  protected readonly texto = computed(() => this.textos()[this.exemploId()])
  protected readonly leitura = computed<Leitura>(() => lerEsquema(this.texto()))
  protected readonly alterado = computed(() => this.texto() !== comoTexto(this.original().esquema))
  private readonly original = computed(() => EXEMPLOS.find((e) => e.id === this.exemploId()) ?? EXEMPLOS[0])

  /** Com o JSON quebrado, o formulário fica na última versão que funcionou, em vez de sumir a cada tecla. */
  protected readonly esquema = linkedSignal<{ leitura: Leitura; id: string }, Esquema>({
    source: () => ({ leitura: this.leitura(), id: this.exemploId() }),
    computation: ({ leitura, id }, anterior) => {
      if (leitura.ok) return leitura.esquema
      if (anterior && anterior.source.id === id) return anterior.value
      return this.original().esquema
    },
    // Espaço, quebra de linha ou "Formatar" não mudam o esquema: não remonta o form.
    equal: (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b),
  })

  protected readonly valor = signal<EstadoDoValor>({ valor: {}, valido: false, erros: 0 })
  protected readonly aba = signal<Aba>('formulario')
  protected readonly celular = signal(false)
  protected readonly guiaAberto = signal(lerGuia())

  constructor() {
    const mq = typeof matchMedia === 'function' ? matchMedia('(max-width: 899px)') : null
    if (mq) {
      this.celular.set(mq.matches)
      const aoMudar = (e: MediaQueryListEvent) => this.celular.set(e.matches)
      mq.addEventListener('change', aoMudar)
      inject(DestroyRef).onDestroy(() => mq.removeEventListener('change', aoMudar))
    }
  }

  protected mostrarGuia(aberto: boolean): void {
    try {
      localStorage.setItem(CHAVE_GUIA, aberto ? '0' : '1')
    } catch {
      // Navegação privada sem storage: o guia só não fica lembrado.
    }
    this.guiaAberto.set(aberto)
  }

  protected escolherExemplo(id: string): void {
    this.exemploId.set(id)
  }

  protected editar(texto: string): void {
    this.textos.update((t) => ({ ...t, [this.exemploId()]: texto }))
  }

  protected restaurar(): void {
    this.editar(comoTexto(this.original().esquema))
  }

  // ---- abas do celular (padrão WAI-ARIA: setas trocam, Home/End vão pras pontas) ----

  protected escolherAba(aba: Aba): void {
    this.aba.set(aba)
  }

  protected teclaNaAba(evento: KeyboardEvent): void {
    const i = ABAS.findIndex((a) => a.id === this.aba())
    const destino =
      evento.key === 'ArrowRight'
        ? (i + 1) % ABAS.length
        : evento.key === 'ArrowLeft'
          ? (i - 1 + ABAS.length) % ABAS.length
          : evento.key === 'Home'
            ? 0
            : evento.key === 'End'
              ? ABAS.length - 1
              : -1
    if (destino < 0) return
    evento.preventDefault()
    this.aba.set(ABAS[destino].id)
    document.getElementById('aba-' + ABAS[destino].id)?.focus()
  }

  protected escondido(aba: Aba): boolean {
    return this.celular() && this.aba() !== aba
  }
}
