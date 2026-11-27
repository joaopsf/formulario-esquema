import type { Esquema } from './motor/tipos'

const pf = { campo: 'tipoPessoa', igual: 'pf' } as const
const pj = { campo: 'tipoPessoa', igual: 'pj' } as const

const cadastroCliente: Esquema = {
  titulo: 'Cadastro de cliente',
  descricao: 'Pessoa física ou jurídica, com endereço e dependentes.',
  textoEnviar: 'Cadastrar',
  campos: [
    {
      nome: 'tipoPessoa',
      tipo: 'radio',
      rotulo: 'Tipo de pessoa',
      obrigatorio: true,
      valorInicial: 'pf',
      opcoes: [
        { valor: 'pf', rotulo: 'Física' },
        { valor: 'pj', rotulo: 'Jurídica' },
      ],
    },
    { nome: 'nome', tipo: 'texto', rotulo: 'Nome completo', obrigatorio: true, minimo: 3, autocomplete: 'name', visivelSe: pf },
    {
      nome: 'cpf',
      tipo: 'texto',
      rotulo: 'CPF',
      ajuda: 'Só os números ou no formato 000.000.000-00.',
      obrigatorio: true,
      cpf: true,
      visivelSe: pf,
    },
    { nome: 'nascimento', tipo: 'data', rotulo: 'Data de nascimento', max: 'hoje', visivelSe: pf },
    { nome: 'idade', tipo: 'numero', rotulo: 'Idade', unidade: 'anos', calculado: { idade: 'nascimento' }, visivelSe: pf },
    { nome: 'razaoSocial', tipo: 'texto', rotulo: 'Razão social', obrigatorio: true, autocomplete: 'organization', visivelSe: pj },
    {
      nome: 'cnpj',
      tipo: 'texto',
      rotulo: 'CNPJ',
      obrigatorio: true,
      padrao: { regex: '^\\d{2}\\.?\\d{3}\\.?\\d{3}/?\\d{4}-?\\d{2}$', mensagem: 'Use o formato 00.000.000/0000-00.' },
      visivelSe: pj,
    },
    { nome: 'email', tipo: 'email', rotulo: 'E-mail', obrigatorio: true, autocomplete: 'email', placeholder: 'nome@empresa.com' },
    {
      nome: 'contato',
      tipo: 'select',
      rotulo: 'Como prefere ser contatado?',
      obrigatorio: true,
      opcoes: [
        { valor: 'email', rotulo: 'E-mail' },
        { valor: 'whatsapp', rotulo: 'WhatsApp' },
        { valor: 'ligacao', rotulo: 'Ligação' },
      ],
    },
    {
      nome: 'celular',
      tipo: 'texto',
      rotulo: 'Celular com DDD',
      autocomplete: 'tel',
      padrao: { regex: '^\\(?\\d{2}\\)?\\s?9?\\d{4}-?\\d{4}$', mensagem: 'Use o formato (31) 99999-9999.' },
      obrigatorioSe: { campo: 'contato', em: ['whatsapp', 'ligacao'] },
      ajuda: 'Obrigatório se o contato for por WhatsApp ou ligação.',
    },
    {
      nome: 'endereco',
      tipo: 'grupo',
      rotulo: 'Endereço',
      campos: [
        {
          nome: 'cep',
          tipo: 'texto',
          rotulo: 'CEP',
          obrigatorio: true,
          autocomplete: 'postal-code',
          padrao: { regex: '^\\d{5}-?\\d{3}$', mensagem: 'O CEP tem 8 números, como 30140-071.' },
        },
        { nome: 'rua', tipo: 'texto', rotulo: 'Rua', obrigatorio: true, autocomplete: 'address-line1' },
        { nome: 'numero', tipo: 'texto', rotulo: 'Número', obrigatorio: true },
        { nome: 'cidade', tipo: 'texto', rotulo: 'Cidade', obrigatorio: true, autocomplete: 'address-level2' },
      ],
    },
    {
      nome: 'dependentes',
      tipo: 'lista',
      rotulo: 'Dependentes',
      rotuloItem: 'Dependente',
      textoAdicionar: 'Adicionar dependente',
      maxItens: 4,
      visivelSe: pf,
      campos: [
        { nome: 'nome', tipo: 'texto', rotulo: 'Nome', obrigatorio: true },
        {
          nome: 'parentesco',
          tipo: 'select',
          rotulo: 'Parentesco',
          obrigatorio: true,
          opcoes: [
            { valor: 'filho', rotulo: 'Filho ou filha' },
            { valor: 'conjuge', rotulo: 'Cônjuge' },
            { valor: 'outro', rotulo: 'Outro' },
          ],
        },
        { nome: 'nascimento', tipo: 'data', rotulo: 'Nascimento', obrigatorio: true, max: 'hoje' },
        { nome: 'idade', tipo: 'numero', rotulo: 'Idade', unidade: 'anos', calculado: { idade: 'nascimento' } },
        {
          nome: 'cpf',
          tipo: 'texto',
          rotulo: 'CPF do dependente',
          cpf: true,
          obrigatorioSe: { campo: 'idade', maiorQue: 17 },
          ajuda: 'Obrigatório a partir dos 18 anos.',
        },
      ],
    },
    { nome: 'aceite', tipo: 'checkbox', rotulo: 'Li e aceito a política de privacidade', obrigatorio: true },
  ],
}

const pedidoReembolso: Esquema = {
  titulo: 'Pedido de reembolso',
  descricao: 'Despesas de uma viagem a trabalho.',
  textoEnviar: 'Enviar pedido',
  campos: [
    { nome: 'colaborador', tipo: 'texto', rotulo: 'Seu nome', obrigatorio: true, autocomplete: 'name' },
    {
      nome: 'matricula',
      tipo: 'texto',
      rotulo: 'Matrícula',
      obrigatorio: true,
      padrao: { regex: '^\\d{6}$', mensagem: 'A matrícula tem 6 números.' },
    },
    {
      nome: 'centroCusto',
      tipo: 'select',
      rotulo: 'Centro de custo',
      obrigatorio: true,
      opcoes: [
        { valor: 'comercial', rotulo: 'Comercial' },
        { valor: 'ti', rotulo: 'Tecnologia' },
        { valor: 'operacoes', rotulo: 'Operações' },
      ],
    },
    {
      nome: 'viagem',
      tipo: 'grupo',
      rotulo: 'Viagem',
      campos: [
        { nome: 'destino', tipo: 'texto', rotulo: 'Destino', obrigatorio: true },
        { nome: 'ida', tipo: 'data', rotulo: 'Ida', obrigatorio: true },
        { nome: 'volta', tipo: 'data', rotulo: 'Volta', obrigatorio: true },
        { nome: 'noites', tipo: 'numero', rotulo: 'Noites fora', calculado: { diasEntre: ['ida', 'volta'] } },
      ],
      validacoes: [{ tipo: 'depois', campo: 'volta', de: 'ida', permiteIgual: true, mensagem: 'A volta não pode ser antes da ida.' }],
    },
    {
      nome: 'despesas',
      tipo: 'lista',
      rotulo: 'Despesas',
      rotuloItem: 'Despesa',
      textoAdicionar: 'Adicionar despesa',
      minItens: 1,
      maxItens: 8,
      campos: [
        {
          nome: 'categoria',
          tipo: 'select',
          rotulo: 'Categoria',
          obrigatorio: true,
          opcoes: [
            { valor: 'transporte', rotulo: 'Transporte' },
            { valor: 'hospedagem', rotulo: 'Hospedagem' },
            { valor: 'alimentacao', rotulo: 'Alimentação' },
            { valor: 'outro', rotulo: 'Outro' },
          ],
        },
        { nome: 'qual', tipo: 'texto', rotulo: 'Qual despesa?', obrigatorio: true, visivelSe: { campo: 'categoria', igual: 'outro' } },
        { nome: 'valor', tipo: 'numero', rotulo: 'Valor', unidade: 'R$', passo: 0.01, obrigatorio: true, min: 0.01, max: 5000 },
      ],
    },
    { nome: 'total', tipo: 'numero', rotulo: 'Total das despesas', unidade: 'R$', calculado: { somaDaLista: 'despesas', campo: 'valor' } },
    { nome: 'adiantamento', tipo: 'checkbox', rotulo: 'Recebi adiantamento antes da viagem' },
    {
      nome: 'valorAdiantamento',
      tipo: 'numero',
      rotulo: 'Valor do adiantamento',
      unidade: 'R$',
      passo: 0.01,
      obrigatorio: true,
      min: 0.01,
      visivelSe: { campo: 'adiantamento', igual: true },
    },
    {
      nome: 'aReceber',
      tipo: 'numero',
      rotulo: 'A receber',
      unidade: 'R$',
      calculado: { subtrai: ['total', 'valorAdiantamento'] },
    },
    {
      nome: 'justificativa',
      tipo: 'texto',
      rotulo: 'Justificativa',
      linhas: 3,
      maximo: 300,
      obrigatorioSe: { campo: 'total', maiorQue: 2000 },
      ajuda: 'Obrigatória quando o total passa de R$ 2.000.',
    },
    { nome: 'declaracao', tipo: 'checkbox', rotulo: 'Declaro que as despesas são reais e guardo os comprovantes', obrigatorio: true },
  ],
}

const inscricaoCurso: Esquema = {
  titulo: 'Inscrição em curso',
  descricao: 'Turma de dezembro, presencial ou online.',
  textoEnviar: 'Fazer inscrição',
  campos: [
    { nome: 'nome', tipo: 'texto', rotulo: 'Nome', obrigatorio: true, autocomplete: 'name' },
    { nome: 'email', tipo: 'email', rotulo: 'E-mail', obrigatorio: true, autocomplete: 'email' },
    { nome: 'confirmarEmail', tipo: 'email', rotulo: 'Confirme o e-mail', obrigatorio: true, autocomplete: 'off' },
    {
      nome: 'modalidade',
      tipo: 'radio',
      rotulo: 'Modalidade',
      obrigatorio: true,
      opcoes: [
        { valor: 'presencial', rotulo: 'Presencial' },
        { valor: 'online', rotulo: 'Online, ao vivo' },
      ],
    },
    {
      nome: 'cidade',
      tipo: 'select',
      rotulo: 'Cidade da turma',
      obrigatorio: true,
      visivelSe: { campo: 'modalidade', igual: 'presencial' },
      opcoes: [
        { valor: 'bh', rotulo: 'Belo Horizonte' },
        { valor: 'sp', rotulo: 'São Paulo' },
      ],
    },
    { nome: 'experiencia', tipo: 'numero', rotulo: 'Anos de experiência na área', min: 0, max: 50, obrigatorio: true },
    { nome: 'acessibilidade', tipo: 'checkbox', rotulo: 'Preciso de algum recurso de acessibilidade' },
    {
      nome: 'qualRecurso',
      tipo: 'texto',
      rotulo: 'Qual recurso?',
      linhas: 2,
      obrigatorio: true,
      visivelSe: {
        todas: [
          { campo: 'acessibilidade', igual: true },
          { campo: 'modalidade', preenchido: true },
        ],
      },
      ajuda: 'Intérprete de Libras, legenda, rampa, material ampliado...',
    },
    { nome: 'termos', tipo: 'checkbox', rotulo: 'Aceito as regras de cancelamento', obrigatorio: true },
  ],
  validacoes: [{ tipo: 'igual', campo: 'confirmarEmail', a: 'email', mensagem: 'Os dois e-mails precisam ser iguais.' }],
}

export interface Exemplo {
  id: string
  nome: string
  esquema: Esquema
}

export const EXEMPLOS: Exemplo[] = [
  { id: 'cliente', nome: 'Cadastro de cliente', esquema: cadastroCliente },
  { id: 'reembolso', nome: 'Pedido de reembolso', esquema: pedidoReembolso },
  { id: 'curso', nome: 'Inscrição em curso', esquema: inscricaoCurso },
]

export const comoTexto = (esquema: Esquema) => JSON.stringify(esquema, null, 2)
