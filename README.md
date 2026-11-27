# Formulário por esquema

Formulário inteiro gerado a partir de um **esquema em JSON**, com validação, campos que dependem de outros, valores calculados e acessibilidade de verdade. Feito em **Angular 22** (standalone, signals, sem zone.js) com **Reactive Forms tipados**.

**[Ver funcionando](https://joaopsf.github.io/formulario-esquema/)** · edite o JSON à esquerda e o formulário muda na hora. No celular, cada parte fica numa aba.

## O problema

Sistema com dezenas de formulários parecidos (cadastro, reembolso, inscrição, vistoria) costuma virar dezenas de componentes copiados, cada um com a sua versão da regra "CPF só se for pessoa física". Quando o formulário passa a ser descrito por dados, dá pra guardar no banco, versionar, deixar outra equipe montar e garantir que validação, acessibilidade e layout saem iguais em todos.

O difícil não é desenhar os campos. É fazer campo condicional, valor calculado, validação cruzada e lista repetível conversarem sem virar um emaranhado, e manter a tela acessível no meio disso.

## O que dá pra fazer

- Escolher um de três exemplos (Cadastro de cliente, Pedido de reembolso, Inscrição em curso) ou escrever o seu.
- Editar o JSON e ver o formulário mudar sem perder o que já foi digitado.
- Errar o JSON e receber a linha, a coluna e uma explicação em português ("vírgula sobrando antes de }"), clicável. O formulário fica na última versão que funcionou.
- Errar a estrutura e receber sugestão: `"obrigatoro"` vira *Você quis dizer "obrigatorio"?*
- Preencher e acompanhar o valor do form em JSON, ao vivo.
- Enviar e ver o resultado numa caixa própria, ou ver o resumo de erros com link pra cada campo.

## O esquema

```json
{
  "titulo": "Pedido de reembolso",
  "campos": [
    { "nome": "ida", "tipo": "data", "rotulo": "Ida", "obrigatorio": true },
    { "nome": "volta", "tipo": "data", "rotulo": "Volta", "obrigatorio": true },
    {
      "nome": "despesas", "tipo": "lista", "rotulo": "Despesas", "rotuloItem": "Despesa", "minItens": 1,
      "campos": [
        { "nome": "valor", "tipo": "numero", "rotulo": "Valor", "unidade": "R$", "min": 0.01 }
      ]
    },
    { "nome": "total", "tipo": "numero", "rotulo": "Total", "calculado": { "somaDaLista": "despesas", "campo": "valor" } },
    { "nome": "justificativa", "tipo": "texto", "rotulo": "Justificativa", "obrigatorioSe": { "campo": "total", "maiorQue": 2000 } }
  ],
  "validacoes": [{ "tipo": "depois", "campo": "volta", "de": "ida", "permiteIgual": true }]
}
```

- **Tipos:** `texto` (vira textarea com `linhas`), `email`, `numero`, `data`, `select`, `radio`, `checkbox`, `grupo` e `lista` (repetível, vira `FormArray`).
- **Validações:** `obrigatorio`, `minimo`/`maximo` (tamanho), `min`/`max` (número ou data, aceita `"hoje"`), `padrao` (regex + mensagem), `cpf`, `minItens`/`maxItens`. Qualquer mensagem pode ser trocada em `mensagens`.
- **Cruzadas** (no grupo): `depois` (fim depois do início) e `igual` (confirmar e-mail).
- **Condicionais:** `visivelSe` e `obrigatorioSe` com `igual`, `diferente`, `em`, `preenchido`, `maiorQue`, `menorQue`, combináveis com `todas` e `alguma`.
- **Calculados:** `soma`, `subtrai`, `multiplica`, `somaDaLista`, `contaItens`, `diasEntre` e `idade`.

## Decisões técnicas

**Motor sem Angular na regra.**
Tudo o que é regra mora em [`src/app/motor`](src/app/motor), em funções puras sobre `FormGroup`: montar o form, aplicar condicionais e cálculos, validar, listar erros. Os componentes só desenham e chamam. Por isso os testes do motor não sobem componente nenhum.

**Sem `eval`.**
Condição e cálculo são objetos com um conjunto fechado de operações. Um esquema pode vir do banco ou de outra equipe; uma expressão em texto seria um interpretador pra manter e uma porta de entrada pra código arbitrário.

**Esconder é `disable()`.**
Campo com `visivelSe` falso é desabilitado: sai do `form.value`, para de validar e não conta pra `valid`. Quando volta, o que a pessoa tinha digitado continua lá. Um detalhe: o Angular marca um grupo como desabilitado quando *todos* os filhos estão, então o motor guarda num `WeakSet` quem foi escondido por regra, pra não confundir os dois casos.

**Regras em rodadas, sem loop.**
Depois de cada `valueChanges`, o motor aplica visibilidade e cálculos com `emitEvent: false` e repete até nada mudar (mostrar A liga um cálculo que mostra B). Tem teto de 10 rodadas pra esquema circular. No fim, revalida de baixo pra cima, porque `obrigatorioSe` e as cruzadas leem outros campos.

**Nome procurado primeiro no próprio grupo.**
Dentro de um dependente, `"campo": "idade"` é a idade do dependente, não a do titular. Se não achar no grupo, procura a partir da raiz (`"endereco.cep"`). O conferidor do esquema usa a mesma regra pra avisar quando um nome não existe.

**Tipagem até onde dá.**
O formato do form só existe em tempo de execução, então não dá pra ter `form.value.nome` tipado. O tipo vai até onde é real: o esquema é uma união discriminada por `tipo`, cada campo gera o seu controle (`FormControl<string>`, `FormControl<number | null>`, `FormControl<boolean>`, `FormGroup`, `FormArray`) e `ControleDe<C>` liga os dois no compilador. TypeScript estrito e `strictTemplates`; o `typecheck` também confere os templates.

**Editar o esquema não apaga o formulário.**
O form fica num `linkedSignal`, que entrega o form anterior na hora de montar o novo. Os valores são copiados pros campos que continuam existindo, a lista ganha os itens que tinha e texto não cai em campo que virou número. Espaço e quebra de linha não remontam nada: o esquema só muda se o conteúdo mudar.

**OnPush em tudo, sem zone.js.**
O Reactive Forms muda os controles por dentro, sem avisar signal. Quando a regra de um campo esconde outro, só o campo que recebeu o evento seria redesenhado. Um signal `versao`, lido por todos os campos e incrementado a cada rodada de regras, resolve isso sem `ChangeDetectorRef` espalhado.

**O editor é um textarea.**
Desfazer, colar, celular e leitor de tela funcionam de graça. Um editor de código pesado (Monaco, CodeMirror) traria centenas de KB pra um campo de texto com números de linha. Tab não fica preso no editor, pra não virar armadilha de teclado.

**Acessibilidade.**
- Cada campo tem `id` derivado do caminho no form (`campo-dependentes-0-nome`), que liga `label`, ajuda, erro e foco.
- Ajuda e erro entram no `aria-describedby`; campo com erro ganha `aria-invalid`. Rádio é `fieldset` com `legend` e `role="radiogroup"`; grupo e lista também são `fieldset`.
- Erro só aparece depois que a pessoa sai do campo ou tenta enviar, e a área de erro é `aria-live`.
- Ao enviar com erro: o foco vai pro primeiro campo errado, um resumo lista todos com link, e uma região `role="status"` anuncia quantos são.
- Adicionar item põe o foco no primeiro campo dele; remover devolve o foco pro botão de adicionar.
- Sem `alert`: o resultado do envio aparece numa caixa que recebe o foco.
- No celular, abas no padrão WAI-ARIA (setas, Home e End). Alvos de toque com 44px.

## Estrutura

```
src/app/
  motor/
    tipos.ts          esquema (união discriminada) e tipos dos controles
    ler-esquema.ts    JSON do editor vira Esquema ou erros com linha e coluna
    construir.ts      esquema vira FormGroup; regras vivas; restaurar valores
    condicoes.ts      visivelSe / obrigatorioSe
    calculos.ts       valores calculados
    validadores.ts    obrigatório, CPF, faixa, padrão, cruzadas...
    erros.ts          mensagens em português e lista de erros na ordem da tela
    datas.ts          AAAA-MM-DD, "hoje", idade
  ui/
    editor-esquema.ts   textarea + linhas + erros clicáveis
    formulario-vivo.ts  monta o form, envio, resumo de erros, resultado
    campo.ts/.html      um campo; grupo e lista usam ele mesmo (recursivo)
    painel-valor.ts     valor ao vivo em JSON
    guia-rapido.ts      "Teste em 1 minuto"
  exemplos.ts         os três esquemas de exemplo
  app.ts/.html        tela dividida no computador, abas no celular
```

## Como rodar

```bash
npm install
npm start            # desenvolvimento em http://localhost:4200
npm test             # testes (Vitest + jsdom, sem navegador)
npm run typecheck    # tipos, incluindo templates
npm run lint         # angular-eslint, falha com qualquer aviso
npm run build        # produção
```

Node 24 ou mais novo.

## Testes

Vitest (runner padrão do Angular 22) com jsdom:

- **leitura do esquema**: vírgula sobrando ou faltando, aspas simples, JSON cortado, mensagem do Firefox (que vem com linha e coluna), propriedade e tipo com erro de digitação, nome repetido, regex quebrada, data que não existe, referência a campo inexistente, `somaDaLista` apontando pra campo que não é número.
- **motor**: controle certo pra cada tipo, validadores, condicional esconde e tira do valor, valor volta quando reaparece, `obrigatorioSe`, escopo do item da lista, `todas`/`alguma`, cadeia de dependências, idade com aniversário por vir, soma sem ruído de ponto flutuante (0,1 + 0,2), campo escondido conta como vazio no cálculo, lista de erros na ordem da tela, valores restaurados depois de editar o esquema.
- **validadores**: CPF (dígitos, sequência repetida, formato), datas com "hoje", cruzadas, mensagens.
- **componentes**: label ligada, `aria-describedby` na ajuda e no erro, foco no primeiro erro ao enviar, anúncio, link do resumo leva o foco, erro some ao corrigir, rádio esconde e mostra campos, cruzada no campo de destino, foco ao adicionar e remover item, resultado com foco, editar o JSON muda o form, JSON quebrado mantém o último form, guia lembrado no aparelho.

O CI (GitHub Actions) roda lint, tipos, testes e build a cada push e publica no GitHub Pages quando passa na `main`.

## O que muda num produto real

- Esquema versionado no back-end, com o mesmo conferidor rodando lá (o motor não depende do Angular na regra, então dá pra extrair).
- Validação assíncrona (CPF já cadastrado, CEP que preenche o endereço).
- Máscara de entrada pra CPF, telefone e dinheiro.
- Layout no esquema (colunas, seções em etapas) e um editor visual de arrastar para quem não escreve JSON.
- JSON Schema formal do próprio esquema, pra ter autocomplete no editor.

## Autor

João Paulo da Silva Ferreira · [joaopaulo.omniahub.com.br](https://joaopaulo.omniahub.com.br) · [LinkedIn](https://www.linkedin.com/in/jo%C3%A3o-paulo-da-silva-ferreira-682aa423/)

Licença MIT.
