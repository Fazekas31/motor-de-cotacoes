# Manual de Como Cotar — Veloce Proteção Veicular

Guia prático para gerar cotações, enviar propostas públicas no WhatsApp, movimentar o funil comercial e administrar tabelas de preço no sistema **Veloce Proteção Veicular**.

- **Acesse o sistema:** https://motor-de-cotacoes-one.vercel.app

---

## 1. Entrar no sistema

Abra o endereço do sistema e informe seu e-mail e senha corporativos:

- **Vendedor:** `vendedor@veloceprotecao.com.br` / `VeloceVendas2026!`
- **Administrador:** `admin@veloceprotecao.com.br` / `VeloceAdmin2026!`

![Tela de login da Veloce Proteção Veicular](./images/01-login.png)

---

## 2. Acompanhar o resumo do dia (Início)

Ao entrar, o painel **Início** mostra os indicadores em tempo real: negociações abertas, propostas emitidas hoje, vendas fechadas e taxa de conversão, além dos atalhos para as negociações e cotações mais recentes.

Para começar uma nova cotação, clique no botão laranja **Nova negociação** (no topo ou no menu lateral).

![Painel Início com indicadores comerciais](./images/02-inicio.png)

---

## 3. Preencher cliente, veículo e simular planos

Na tela **Nova negociação e cotação**:

1. **Dados do cliente:** informe nome completo e celular/WhatsApp (e-mail e observações internas são opcionais; observações internas nunca aparecem para o cliente na proposta).
2. **Veículo e enquadramento:**
   - Escolha o tipo (**Carro**, **Moto** ou **Caminhão**), a **Base de atendimento** e a **UF de circulação**.
   - Use a **Consulta rápida na tabela FIPE** (Marca → Modelo → Ano) para preencher o valor automaticamente **ou** digite Marca, Modelo, Ano e Valor FIPE diretamente nos campos manuais caso a API FIPE esteja temporariamente limitada.
3. **Ajustar planos, adicionais, cupom e adesão:**
   - Os planos elegíveis aparecem **lado a lado** com mensalidade, adesão, participação, exigência de rastreador e lista completa de serviços da regional.
   - Selecione o **plano escolhido**, marque eventuais **adicionais** (o sistema bloqueia automaticamente opções conflitantes), aplique **cupom de 5%, 10% ou 15%** (desconto apenas na mensalidade) e, se combinar outra taxa de adesão com o cliente, preencha o campo **Adesão combinada (R$)** no cartão do plano.
   - Caso o veículo esteja **fora da tabela** (acima do teto, ano anterior ao mínimo ou modelo não coberto), o sistema mostra o motivo explícito e permite gravar a cotação mesmo assim para manter o registro no histórico e no funil.
4. Clique em **Gerar cotação e link da proposta**. O sistema atribui um número sequencial (`#0001`, `#0002`...) e congela um **retrato imutável** válido por 7 dias.

![Tela de nova negociação com simulação de planos lado a lado](./images/03-nova-cotacao.png)

---

## 4. Enviar a proposta pública para o cliente

Logo após gravar a cotação, use os botões **Abrir proposta pública**, **Enviar no WhatsApp** ou **Copiar link**.

O link `/proposta/<codigo>` abre diretamente no celular ou computador do cliente **sem exigir login**, em formato de documento oficial da **Veloce Proteção Veicular**, com:

- Dados do cliente, veículo, placa, UF e valor FIPE;
- Planos cotados com destaque para o plano escolhido, mensalidade, adesão, participação, serviços inclusos e validade de 7 dias;
- Botões para **Falar com o vendedor no WhatsApp**, **Copiar link** e **Imprimir / Salvar PDF**.

![Proposta pública oficial da Veloce Proteção Veicular](./images/04-proposta-publica.png)

---

## 5. Movimentar o Funil de negociações e consultar o Histórico

- Em **Funil (`/negociacoes`)**, cada cotação gerada entra automaticamente na etapa **Cotação**. Use o seletor de etapa ou o botão **Avançar para...** para mover o cliente entre **Novo lead → Cotação → Em negociação → Venda** (ou **Perdida**). Também é possível cadastrar um **Novo lead rápido** antes de cotar e registrar anotações internas em cada cartão.
- Em **Cotações (`/cotacoes`)**, busque por número, cliente, placa ou modelo, filtre por status (*Na tabela* / *Fora da tabela*), copie o link público ou clique em **Retrato** para auditar todos os valores e serviços congelados na data da emissão.

![Funil de negociações com etapas comerciais](./images/05-funil.png)

---

## 6. Administração das tabelas (somente Administrador)

Usuários com perfil **Administrador** veem o menu **Configuração (`/configuracao`)**, bloqueado para vendedores e visitantes não autenticados.

Nas abas do painel administrativo é possível criar e editar **Tabelas de preços** (vigência, adesão padrão, tetos e faixas FIPE), **Planos** (composição de serviços e adicionais por regional), **Regionais** (UFs), **Bases**, **Serviços**, **Adicionais** (preços e conflitos) e **Usuários**, além de consultar a lista de **Veículos** importados.

> **Garantia de histórico:** alterações feitas em `/configuracao` passam a valer imediatamente para novas cotações, mas **nunca alteram** cotações e propostas já emitidas anteriormente.

![Painel administrativo de configuração das tabelas](./images/06-configuracao.png)
