# Açaí da Praça: o site em duas partes

Dois sites que usam o **mesmo banco de dados (D1)** e as **mesmas fotos (R2)**:

| Parte | Pasta | Quem usa | Endereço sugerido |
|---|---|---|---|
| **Loja** | `publico/` | o cliente | acai-da-praca.SEU-NOME.workers.dev |
| **Painel** | `painel/` | só o dono | acai-painel.SEU-NOME.workers.dev (protegido pelo Cloudflare Access) |

A loja **não tem nenhuma função de administrador**. Quem usa a loja não consegue chegar no painel, nem por tentativa.

## Mapa das pastas

```
publico/        a loja (cliente)
  src/index.js    o servidor da loja (cardápio, CEP, frete, pedido)
  site/           o que aparece no celular (index.html, css/, js/)
painel/         o painel do dono
  src/index.js    o servidor do painel (senha, produtos, fotos, pedidos, conexões)
  site/           telas do painel
servidor/       código usado pelos dois servidores (banco, segurança, fotos, pedidos, mapa)
compartilhado/  regras que o servidor e o navegador usam IGUAIS (preços, cupom, frete, endereço)
mapa/Code.gs    o ÚNICO uso do Google Apps Script: calcular a distância da entrega
ferramentas/    sincronizar.js (copia compartilhado/ para as duas lojas)
testes/         testes automáticos (rode: npm run testar)
```

**Regra de ouro:** mudou algo em `compartilhado/`? Rode `npm run sincronizar` e depois `npm run testar`.

## Mini dicionário (nomes em português → o que são)

| Nome no código | Significa |
|---|---|
| `publico`, `painel` | loja do cliente, painel do dono |
| `lerCardapio` / `gravarCardapio` | ler / gravar o cardápio no banco |
| `criarPedido` | receber um pedido e recalcular o preço no servidor |
| `taxaDistancia` | valor da entrega pela distância |
| `validarEndereco` / `acharBairro` | conferir CEP, rua, número e bairro |
| `limitar` | bloquear quem tenta demais (anti-robô) |
| `registrar` | anotar tentativas suspeitas |
| `sessao` | login do dono (cookie com validade de 8 horas) |
| `tamanhos`, `produtos`, `combos`, `bairros`, `cupons`, `pedidos` | tabelas do banco |
| `copo`, `sacola`, `cliente` | o copo em montagem, o carrinho, os dados de quem pede |
| `buscar` / `buscarTodos` | achar elementos da página |
| `chamarServidor` | falar com o servidor |
| `avisar` | mostrar o aviso de cima ("Salvo!") |
| `formatarReais`, `paraCentavos` | R$ 7,00 ↔ 700 (o dinheiro é guardado em centavos) |
| `ativo`, `esgotado` | aparece no site / acabou hoje |
| `freteModo` | cobrar por `bairro` ou `distancia` |

## Publicar (faça uma vez, na ordem)

1. **GitHub:** crie um repositório privado e envie esta pasta inteira.
2. **Cloudflare → Storage & Databases → D1:** crie o banco `acai`. Copie o **Database ID**.
3. **Cloudflare → R2:** crie o bucket `acai-fotos`.
4. Abra `publico/wrangler.toml` e `painel/wrangler.toml` e troque `COLE-AQUI-O-ID-DO-BANCO` pelo ID do passo 2 (nos dois). Salve no GitHub.
5. **Cloudflare → Workers & Pages → Create → Import a repository:** crie **dois** projetos do mesmo repositório:
   - nome `acai-da-praca`, **Root directory** = `publico`
   - nome `acai-painel`, **Root directory** = `painel`
   O banco é criado sozinho no primeiro acesso; o cardápio inicial já vem pronto.
6. **Proteger o painel (Cloudflare Zero Trust → Access → Applications → Add → Self-hosted):** coloque o endereço do `acai-painel`, crie a regra "Emails" com **só o seu e-mail**. Copie o **Application Audience (AUD)** e o **nome da equipe** (`NOME.cloudflareaccess.com`). Em `painel/wrangler.toml` preencha `ACCESS_AUD` e `ACCESS_TEAM` (só o NOME). Salve no GitHub.
7. Abra o painel, **crie a senha** (10 letras ou mais) e vá na aba **Conexões** para o passo do mapa.
8. **Mapa (opcional):** na aba Conexões copie o código, cole em script.google.com, implante como App da Web ("Qualquer pessoa"), cole o link `/exec` no painel e teste.
9. **Turnstile (opcional, anti-robô):** crie um widget no Cloudflare, cole a *chave do site* na aba Loja e guarde a *chave secreta* como segredo `TURNSTILE_SECRET` do projeto `acai-da-praca`. Sem o segredo, a verificação fica desligada.
10. Depois de **7 dias** funcionando, desative a planilha e o Cloudinary antigos.

Nunca mande senha, chave secreta ou token no chat nem guarde no GitHub.

## O que o site guarda

- **Pedido:** código, itens, total e bairro ficam no banco. O endereço é apagado depois de `diasGuardarEndereco` dias (padrão 3; 0 = nunca guardar).
- **Nome e telefone:** só no celular do cliente e na mensagem do WhatsApp.
- **Fotos:** R2, até 300 KB cada, nomes sorteados; fotos que ninguém usa mais são apagadas. Cada recipiente, combo, base e adicional tem o seu botão "+ Foto" no painel. A foto do recipiente (ou do combo) é a capa que o cliente vê enquanto monta o copo. Sem foto, aparece o tamanho em ml.

## Segurança em resumo

Cloudflare Access + senha do dono; cookie `HttpOnly`/`Secure`/`SameSite=Strict`; conferência de origem; limite de tentativas por IP; todo preço recalculado no servidor; SQL sempre com parâmetros; textos sempre escapados; envio de foto conferido pelo conteúdo; política de segurança (CSP) e demais cabeçalhos em `_headers`; registro de tentativas suspeitas (aba Loja).

## Fontes e GSAP

As fontes (Google Fonts) e a animação (GSAP, cdnjs) são carregadas de fora. Se quiser tudo próprio, baixe os arquivos para `publico/site/js/` e troque as tags no `index.html`, e remova esses endereços da CSP em `_headers`.

## Aplicativos Android (cliente e dono)

Dois aplicativos, gerados pelo GitHub (sem instalar nada no computador):

| App | Nome | O que faz |
|---|---|---|
| `apps/cliente` | Açaí da Praça | A loja do cliente dentro de um app |
| `apps/dono` | Açaí da Praça Dono | O painel do dono dentro de um app (abre o painel que está no ar) |

**Gerar os APKs**
1. No GitHub, abra o repositório > **Settings > Secrets and variables > Actions > Variables > New repository variable**.
2. Crie `URL_LOJA` com o endereço da loja (ex.: `https://acai-da-praca.NOME.workers.dev`) e `URL_PAINEL` com o do painel. Sem barra no final.
3. Vá na aba **Actions > Gerar APK > Run workflow**. Espere uns 10 minutos.
4. Abra a execução concluída e baixe, em **Artifacts**, `acai-cliente-apk` e `acai-dono-apk`. Dentro de cada um está o arquivo `.apk`.
5. Envie o `.apk` para o celular e abra. O Android pede para permitir a instalação de fontes desconhecidas.

**Cuidados**
- O APK sai como "debug": serve para instalar e usar, mas **não** para publicar na Play Store. Para a loja do Google é preciso uma chave de assinatura própria e a versão "release".
- O app do dono só funciona com o painel no ar e com o Cloudflare Access liberando o seu e-mail.
- O app do cliente usa o servidor da loja. Sem `URL_LOJA`, as telas abrem mas o cardápio não carrega.
- O ícone fica em `apps/*/assets/icon-only.png`. Troque pela sua logo (1024 x 1024) e gere de novo.


## Pagamento com Pix (QR code)

- Quando o cliente escolhe **Pix**, depois de registrar o pedido aparece o **QR code já com o valor** e o "copia e cola". O botão **Enviar pelo WhatsApp fica travado** até o pagamento ser confirmado. Quando confirma, a tela mostra "Pagamento confirmado!" e o botão libera.
- A chave Pix é a que está em **Painel → Loja → Chave Pix** (começa como `davibarreto1389@gmail.com`). Se esse campo ficar vazio, o Pix vira só um aviso e o pedido vai direto para o WhatsApp.
- O valor vem do servidor (o cliente não consegue mudar). O código do pedido vai junto no Pix (ex.: `ACAILWBVR`).
- **Como o pagamento é confirmado (2 jeitos):**
  1. **Manual (já funciona, sem nada extra):** no **Painel → Pedidos**, o pedido aparece como "Aguardando Pix". Confira no app do banco e toque em **"Confirmar que recebi o Pix"**. Em até 4 segundos a tela do cliente libera o WhatsApp.
  2. **Automático (opcional, Mercado Pago):** crie uma conta no Mercado Pago, pegue o *Access Token* de produção e cadastre no Cloudflare como **segredo** chamado `MERCADOPAGO_TOKEN`: Workers → `publico` → Settings → Variables and Secrets → Add → tipo **Secret**. **Nunca mande esse token em chat nem coloque no GitHub.** Com ele, o site gera o Pix pelo Mercado Pago e confirma sozinho quando o dinheiro cai (status aprovado, mesmo código e mesmo valor). O Painel → Conexões mostra se está ligado.
- A mensagem do WhatsApp diz "Pix PAGO (confirmado pelo sistema/pela loja)". A fonte da verdade para você é o selo **"Pix pago"** no painel.
- Se o cliente fechar a página, o Pix pendente fica guardado no navegador dele e aparece um aviso "Continuar" na tela inicial.
- Arquivos: `compartilhado/pix.js`, `compartilhado/qr.js`, `servidor/mercadopago.js`, `servidor/pedidos.js` (`situacaoPagamento`, `confirmarPagamento`), `publico/site/js/pedido_apoio.js` (`telaPix`).
