import { ChangeDetectionStrategy, Component, input } from '@angular/core'

export type NomeIcone =
  | 'enviar'
  | 'adicionar'
  | 'remover'
  | 'copiar'
  | 'ok'
  | 'formatar'
  | 'restaurar'
  | 'limpar'
  | 'ajuda'
  | 'alerta'
  | 'codigo'
  | 'formulario'
  | 'chaves'
  | 'fechar'

// Ícones de traço com currentColor: herdam a cor do botão e não pesam nada.
@Component({
  selector: 'app-icone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'icone', 'aria-hidden': 'true' },
  template: `
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      focusable="false"
    >
      @switch (nome()) {
        @case ('enviar') {
          <path d="M22 2 11 13" />
          <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
        }
        @case ('adicionar') {
          <path d="M12 5v14M5 12h14" />
        }
        @case ('remover') {
          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
          <path d="M10 11v6M14 11v6" />
        }
        @case ('copiar') {
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
        }
        @case ('ok') {
          <path d="M20 6 9 17l-5-5" />
        }
        @case ('formatar') {
          <path d="M4 6h16M4 12h10M4 18h13" />
        }
        @case ('restaurar') {
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        }
        @case ('limpar') {
          <path d="m7 21-4-4L15 5l6 6-8 8" />
          <path d="M7 21h12M9 11l6 6" />
        }
        @case ('ajuda') {
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" />
        }
        @case ('alerta') {
          <path d="M12 3 2 21h20L12 3Z" />
          <path d="M12 10v4M12 18h.01" />
        }
        @case ('codigo') {
          <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />
        }
        @case ('formulario') {
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        }
        @case ('chaves') {
          <path d="M8 3H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1" />
          <path d="M16 3h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1" />
        }
        @case ('fechar') {
          <path d="M18 6 6 18M6 6l12 12" />
        }
      }
    </svg>
  `,
})
export class Icone {
  readonly nome = input.required<NomeIcone>()
}
