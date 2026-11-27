import { Injectable, signal } from '@angular/core'

/**
 * Estado da tela compartilhado entre o formulário e cada campo (um por formulário, via providers).
 *
 * O Reactive Forms muda os controles por dentro, sem avisar signals. Quando a regra de um campo
 * esconde ou mostra outro, só o campo que recebeu o evento seria redesenhado (OnPush).
 * `versao` sobe a cada rodada de regras e todo campo lê ela, então a tela inteira acompanha.
 */
@Injectable()
export class EstadoFormulario {
  readonly versao = signal(0)
  /** Depois da primeira tentativa de envio, todo erro aparece, mesmo em campo que a pessoa não tocou. */
  readonly enviado = signal(false)

  /** Texto da região aria-live: o leitor de tela fala sem tirar o foco do lugar. */
  readonly anuncio = signal('')

  avisar(): void {
    this.versao.update((v) => v + 1)
  }

  anunciar(texto: string): void {
    // Limpa antes: a mesma frase duas vezes seguidas não seria lida de novo.
    this.anuncio.set('')
    setTimeout(() => this.anuncio.set(texto), 60)
  }
}
