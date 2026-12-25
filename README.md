<!-- pregao:inicio -->

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/pregao-dark.svg?v=0"><img src="assets/pregao-light.svg?v=0" alt="Guilherme Jubé Pires, desenvolvedor em Portugal. Gráfico de velas do pregão do perfil, último preço 1.046,15." width="100%"></picture>

**Mova este gráfico.** Escolha um lado, confirme a issue e a sua vela entra no meu perfil em cerca de um minuto.

<a href="https://github.com/jubezola/jubezola/issues/new?title=ordem%7Ccompra&body=Clique%20em%20%22Create%22%20para%20enviar%20a%20ordem.%20N%C3%A3o%20precisa%20escrever%20nada."><picture><source media="(prefers-color-scheme: dark)" srcset="assets/comprar-dark.svg?v=0"><img src="assets/comprar-light.svg?v=0" alt="Comprar" height="44"></picture></a> <a href="https://github.com/jubezola/jubezola/issues/new?title=ordem%7Cvenda&body=Clique%20em%20%22Create%22%20para%20enviar%20a%20ordem.%20N%C3%A3o%20precisa%20escrever%20nada."><picture><source media="(prefers-color-scheme: dark)" srcset="assets/vender-dark.svg?v=0"><img src="assets/vender-light.svg?v=0" alt="Vender" height="44"></picture></a>

Nenhuma ordem de visitante ainda. A primeira vela cheia do gráfico pode ser a sua.

<!-- pregao:fim -->

<br>

## YeStrading

Simulador de day trade com dinheiro fictício e um coach de IA focado em processo e gestão de risco. Feito com TypeScript, React e Fastify.

<a href="https://yestrading.vercel.app"><img src="assets/yestrading.gif" width="100%" alt="Gravação do YeStrading: venda com stop e alvo, checklist antes da ordem, posição aberta e saída no stop com perda de 1,02R"></a>

Na gravação, uma venda passa pelo checklist, abre com stop e alvo e sai no stop com −1,02R. A perda ficou no tamanho planejado, e é isso que o simulador treina.

**[Abrir a demonstração](https://yestrading.vercel.app)** · [Ver o código](https://github.com/jubezola/yestrading-demo)

<details>
<summary><b>Como o simulador funciona</b></summary>
<br>

```mermaid
flowchart LR
  A[Código do dia] --> B[Motor de mercado]
  B --> C[Gráfico e livro]
  C --> D[Checklist]
  D --> E[Ordem com stop e alvo]
  E --> F[Diário e métricas]
  F --> G[Coach de IA]
  G --> D
```

- **Mercado determinístico.** O mesmo código do dia gera sempre o mesmo pregão, então dá para repetir e comparar decisões.
- **Fatos antes da IA.** O motor calcula os números e o modelo de linguagem só os explica.
- **Replay de dados reais.** Importa CSV do Profit, MetaTrader ou TradingView e avança barra a barra.

</details>

<details>
<summary><b>Tecnologias</b></summary>
<br>

TypeScript · JavaScript · Python · Java · PHP · MySQL

</details>

<details>
<summary><b>Como o gráfico do topo funciona</b></summary>
<br>

O preço é fictício. Cada clique abre uma issue, e uma GitHub Action lê o lado escolhido, calcula a vela, redesenha o SVG e fecha a issue. Velas cheias são ordens de visitantes e velas vazadas são a abertura simulada. O código está em [`scripts/pregao.mjs`](scripts/pregao.mjs).

</details>

<br>

**Contato:** guilhermejube2301@gmail.com
