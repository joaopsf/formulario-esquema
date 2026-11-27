import type { FormArray, FormControl, FormGroup } from '@angular/forms'

// ---------------------------------------------------------------------------
// O esquema: é isto que a pessoa escreve no editor (em JSON).
// ---------------------------------------------------------------------------

export type Primitivo = string | number | boolean | null

/** Condição usada em `visivelSe` e `obrigatorioSe`. O `campo` é procurado primeiro no mesmo grupo, depois a partir da raiz. */
export type Condicao =
  | { campo: string; igual: Primitivo }
  | { campo: string; diferente: Primitivo }
  | { campo: string; em: Primitivo[] }
  | { campo: string; preenchido: boolean }
  | { campo: string; maiorQue: number }
  | { campo: string; menorQue: number }
  | { todas: Condicao[] }
  | { alguma: Condicao[] }

/** Valor calculado de um campo numérico. Sem `eval`: só estas operações. */
export type Calculo =
  | { soma: string[] }
  | { subtrai: [string, string] }
  | { multiplica: string[] }
  | { somaDaLista: string; campo: string }
  | { contaItens: string }
  | { diasEntre: [string, string] }
  | { idade: string }

/** Validação que olha mais de um campo do mesmo grupo. O erro aparece no `campo`. */
export type ValidacaoCruzada =
  | { tipo: 'depois'; campo: string; de: string; permiteIgual?: boolean; mensagem?: string }
  | { tipo: 'igual'; campo: string; a: string; mensagem?: string }

export interface Opcao {
  valor: string
  rotulo: string
}

export interface Padrao {
  regex: string
  mensagem: string
}

export type TipoErro = 'obrigatorio' | 'email' | 'cpf' | 'padrao' | 'minimo' | 'maximo' | 'min' | 'max' | 'minItens' | 'maxItens'

interface CampoBase {
  nome: string
  rotulo: string
  ajuda?: string
  visivelSe?: Condicao
}

interface CampoPreenchivel extends CampoBase {
  obrigatorio?: boolean
  obrigatorioSe?: Condicao
  mensagens?: Partial<Record<TipoErro, string>>
}

export interface CampoTexto extends CampoPreenchivel {
  tipo: 'texto'
  valorInicial?: string
  minimo?: number
  maximo?: number
  padrao?: Padrao
  cpf?: boolean
  linhas?: number
  placeholder?: string
  autocomplete?: string
}

export interface CampoEmail extends CampoPreenchivel {
  tipo: 'email'
  valorInicial?: string
  placeholder?: string
  autocomplete?: string
}

export interface CampoNumero extends CampoPreenchivel {
  tipo: 'numero'
  valorInicial?: number
  min?: number
  max?: number
  passo?: number
  unidade?: string
  calculado?: Calculo
  placeholder?: string
}

/** Datas no formato AAAA-MM-DD. `min` e `max` aceitam também "hoje". */
export interface CampoData extends CampoPreenchivel {
  tipo: 'data'
  valorInicial?: string
  min?: string
  max?: string
}

export interface CampoSelect extends CampoPreenchivel {
  tipo: 'select'
  valorInicial?: string
  opcoes: Opcao[]
}

export interface CampoRadio extends CampoPreenchivel {
  tipo: 'radio'
  valorInicial?: string
  opcoes: Opcao[]
}

/** Em checkbox, `obrigatorio` quer dizer "tem que marcar". */
export interface CampoCheckbox extends CampoPreenchivel {
  tipo: 'checkbox'
  valorInicial?: boolean
}

export interface CampoGrupo extends CampoBase {
  tipo: 'grupo'
  campos: Campo[]
  validacoes?: ValidacaoCruzada[]
}

export interface CampoLista extends CampoBase {
  tipo: 'lista'
  campos: Campo[]
  rotuloItem?: string
  textoAdicionar?: string
  minItens?: number
  maxItens?: number
  itensIniciais?: number
  validacoes?: ValidacaoCruzada[]
}

export type Campo = CampoTexto | CampoEmail | CampoNumero | CampoData | CampoSelect | CampoRadio | CampoCheckbox | CampoGrupo | CampoLista

export type TipoCampo = Campo['tipo']
export type CampoFolha = Exclude<Campo, CampoGrupo | CampoLista>

export interface Esquema {
  titulo: string
  descricao?: string
  textoEnviar?: string
  campos: Campo[]
  validacoes?: ValidacaoCruzada[]
}

// ---------------------------------------------------------------------------
// Os controles: o formato do form só é conhecido em tempo de execução,
// então o tipo vai até o tipo de controle de cada campo.
// ---------------------------------------------------------------------------

export type ControleTexto = FormControl<string>
export type ControleNumero = FormControl<number | null>
export type ControleMarcado = FormControl<boolean>
export type ControleFolha = ControleTexto | ControleNumero | ControleMarcado
export type Controle = ControleFolha | Grupo | Lista
export type Grupo = FormGroup<Record<string, Controle>>
export type Lista = FormArray<Grupo>

/** Liga cada tipo de campo ao controle que ele gera. */
export type ControleDe<C extends Campo> = C extends CampoNumero
  ? ControleNumero
  : C extends CampoCheckbox
    ? ControleMarcado
    : C extends CampoGrupo
      ? Grupo
      : C extends CampoLista
        ? Lista
        : ControleTexto

/** Caminho de um campo no form: ['dependentes', 0, 'nome']. Vira o id do elemento na tela. */
export type Caminho = readonly (string | number)[]

export function idDoCampo(caminho: Caminho): string {
  return 'campo-' + caminho.join('-')
}
