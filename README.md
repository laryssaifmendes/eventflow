# EventFlow — eventos acadêmicos

Protótipo navegável para gestão de eventos, inscrições, credenciamento e certificados, baseado na ERS v2.0.

## Executar

Abra `index.html` em um navegador. Para testar câmera e links públicos em ambiente de desenvolvimento, sirva a pasta por `localhost` ou HTTPS. A imagem do QR Code do ingresso é carregada pelo serviço `api.qrserver.com`.

## Acessos de demonstração

- **Admin:** `admin@eventflow.demo` / `Admin2026!`
- **Participante:** `marina@eventflow.demo` / `Marina2026!`

Os acessos são fixos no código para demonstração. A redefinição de senha simula o código de e-mail na própria interface.

## Fluxos disponíveis

- Catálogo de eventos, busca, filtros, detalhes, criação, edição e cancelamento; login amostral e criação de perfil local.
- Inscrição com limite de vagas; cancelamento de inscrição e promoção da próxima pessoa na lista de espera.
- Comprovante com QR Code, leitura pela câmera ou código digitado e confirmação de presença.
- Emissão de certificado após o check-in, com hash SHA-256, impressão em PDF e consulta pública pelo código.
- Painel administrativo de eventos e presença, histórico, gestão dos códigos, relatórios CSV e impressão de relatório em PDF.
- Central de notificações local, perfil de demonstração, recuperação de senha demonstrativa, FAQ e tema escuro.

## Limites da demonstração

O projeto atual é composto por arquivos estáticos. Eventos, contas, inscrições, lista de espera, check-ins, certificados e avisos ficam no `localStorage` do navegador e não são sincronizados entre dispositivos. Os avisos não são enviados por e-mail; o acesso e a validação pública consultam somente os dados locais daquele navegador. Senhas e permissões não têm segurança de produção.

A ERS v2.0 também especifica API REST Node/Express, PostgreSQL, autenticação com bcrypt/JWT, envio SMTP, HTTPS, sincronização do check-in offline e hospedagem no Render. Esses serviços não estão conectados nesta demonstração e precisam ser implementados no backend antes de uso real.

## Arquivos

- `index.html` — estrutura das telas e login.
- `script.js` — catálogo, gestão de eventos, check-in e certificados.
- `assets/admin.js` — dashboard administrativo e histórico.
- `assets/ers.js` — validação pública, lista de espera, avisos locais, recuperação demonstrativa e exportação PDF.
- `assets/style.css`, `assets/theme.css`, `assets/admin.css`, `assets/ers.css` — estilos e temas.
