import { ChangeDetectionStrategy, Component, output } from '@angular/core'
import { Icone } from './icone'

// Caixa "Teste em 1 minuto": diz pra quem chega pelo link o que o app faz e o que testar.
// Quem decide se ela aparece é o App (lembra no aparelho e reabre pelo "Como testar").
@Component({
  selector: 'app-guia-rapido',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="guia" aria-labelledby="guia-titulo">
      <div class="guia__cabeca">
        <h2 id="guia-titulo">Teste em 1 minuto</h2>
        <button type="button" class="guia__fechar" aria-label="Fechar o guia" (click)="fechar.emit()">
          <app-icone nome="fechar" />
        </button>
      </div>
      <p class="guia__oque">
        O formulário sai inteiro do JSON do editor: campos, validação, campos que aparecem conforme a resposta e valores calculados. Mudou o
        JSON, mudou o formulário. No celular, cada parte fica numa aba.
      </p>
      <ol>
        <li>Clique em <b>Cadastrar</b> com tudo vazio: o foco vai pro primeiro erro e o resumo lista os outros, com link pra cada um.</li>
        <li>Troque <b>Tipo de pessoa</b> para <b>Jurídica</b>: CPF e dependentes somem, razão social e CNPJ aparecem.</li>
        <li>
          No editor, troque <code>"rotulo": "Nome completo"</code> por outro texto, ou apague uma vírgula pra ver o erro com linha e coluna.
        </li>
        <li>Abra o <b>Pedido de reembolso</b>, adicione despesas e coloque a volta antes da ida.</li>
      </ol>
      <p class="guia__reparar">
        <b>Repare:</b> editar o esquema não apaga o que você já digitou, o total e a idade são calculados sozinhos, e dá pra fazer tudo só
        com o teclado.
      </p>
      <button type="button" class="botao botao--primario" (click)="fechar.emit()">
        <app-icone nome="ok" />
        Entendi
      </button>
    </section>
  `,
})
export class GuiaRapido {
  readonly fechar = output()
}
