# GFinance

Sistema de gestão financeira para um pequeno negócio familiar. Três responsáveis dividem o mesmo tablet para registrar o que entra e o que sai, manter clientes e fornecedores, acompanhar quanto cada cliente ainda deve e conferir o resultado de cada período. Toda inclusão ou edição fica registrada com quem fez, o que fez e quando.

Projeto acadêmico do curso de Análise e Desenvolvimento de Sistemas, feito para um negócio real.

## Funcionalidades

- **Clientes**: cadastro, consulta e edição, com o valor que o cliente deve, quanto já pagou e quanto falta pagar.
- **Entradas**: recebimentos vinculados a um cliente.
- **Pagamentos**: cadastro de fornecedores, com o total já pago a cada um.
- **Saídas**: valores pagos a fornecedores cadastrados.
- **Relatórios**: total de entradas, total de saídas e resultado por período, com gráfico dos últimos 6 meses.
- **Histórico**: lista somente leitura de todas as alterações, com o responsável, a ação, o registro, o valor e a data.
- **Identificação por operação**: ao salvar, o sistema pergunta "Quem vai fazer essa alteração?". A escolha não fica guardada e é pedida de novo na próxima alteração.

## Tecnologias

| Parte | Tecnologias |
|---|---|
| Backend (API REST) | Java 21, Spring Boot 4.2, Spring Data JPA (Hibernate), Spring Security, Bean Validation, Flyway, Maven |
| Banco de dados | PostgreSQL 18, com triggers que gravam o histórico e uma view para consultá-lo |
| Aplicativo e site | React Native, Expo, TypeScript, Expo Router, React Native Web |
| Testes | JUnit 5 e Spring Boot Test, rodando contra um PostgreSQL de teste |
| Infraestrutura | Docker, Render (aplicação), Aiven (PostgreSQL), GitHub Actions (testes e backup diário criptografado) |

O backend serve a API e o site no mesmo endereço. O aplicativo Android usa a mesma API.

### Segurança

- Login com sessão por cookie `HttpOnly` e proteção contra CSRF.
- Senhas guardadas com hash; 5 tentativas erradas bloqueiam o login por 1 minuto.
- Cabeçalhos de segurança (CSP, HSTS e outros) e conexão com o banco por SSL com verificação de certificado.
- Entradas e saídas usam `Idempotency-Key`: se a conexão cair e a pessoa tentar de novo, o registro não é duplicado.
- Nenhuma senha ou chave fica no código. Tudo vem de variáveis de ambiente.
- Verificação de dependências vulneráveis com OWASP Dependency-Check.

## Orientação a objetos no GFinance

O backend em Java foi escrito seguindo os princípios de orientação a objetos. Abaixo, onde cada conceito aparece no código (`backend/backend/src/main/java/com/GFinance/backend`).

### Classes e objetos

Cada parte do sistema é uma classe com responsabilidade própria, organizada em camadas:

- `model`: entidades do domínio (`Cliente`, `Fornecedor`, `Recebimento`, `Saida`, `Responsavel`, `Historico`, `Usuario`, `ChaveIdempotencia`).
- `controller`: recebem as requisições HTTP (`ClienteController`, `SaidaController`, `AuthController`...).
- `service`: regras de negócio (`ClienteService`, `RecebimentoService`, `RelatorioService`, `AutenticacaoService`...).
- `repository`: acesso ao banco.
- `dto`: objetos de entrada e saída da API.
- `config`: segurança, filtros, tratamento de erros e site.

Os objetos são criados com `new` nas regras de negócio, como `new Recebimento()` em `RecebimentoService`, e preenchidos antes de serem salvos.

### Encapsulamento

- Todos os atributos das entidades são `private` e só são acessados por getters e setters (`Cliente`, `Saida`, `Recebimento`...).
- Alguns atributos não têm setter de propósito: o `id` é gerado pelo banco e não pode ser alterado pelo código.
- Os serviços guardam suas dependências em atributos `private final`, que não mudam depois da construção.
- Constantes internas ficam `private static final`, como o fuso horário (`FUSO`) e os limites de tentativas de login.

### Herança

- Exceções próprias do domínio herdam de `RuntimeException`: `RegraDeNegocioException`, `RegistroNaoEncontradoException`, `ResponsavelInvalidoException`, `LoginInvalidoException`, `UsuarioBloqueadoException` e `ChaveIdempotenciaInvalidaException`.
- Os filtros de requisição `CsrfCookieFilter` e `SessaoMaximaFilter` herdam de `OncePerRequestFilter`.
- No aplicativo (TypeScript), `ApiError` herda de `Error`.

### Polimorfismo

- **Sobrescrita (`@Override`)**: os filtros sobrescrevem `doFilterInternal` e `shouldNotFilter`; `SiteWebConfig` sobrescreve `addResourceHandlers`; `AdminInicialService` sobrescreve `run`; `ChaveIdempotenciaId` sobrescreve `equals` e `hashCode`.
- **Sobrecarga**: `TratadorDeErros` tem dois métodos `resposta` com parâmetros diferentes, e `ErroApiResponse` tem dois construtores.
- **Tratamento por tipo**: `TratadorDeErros` recebe exceções diferentes e devolve, para cada uma, o código HTTP e a mensagem corretos.

### Abstração e interfaces

- Os repositórios são interfaces que estendem `JpaRepository` (`ClienteRepository`, `SaidaRepository`...). O código usa os métodos da interface e o Spring cria a implementação.
- Classes que implementam interfaces do framework: `SiteWebConfig implements WebMvcConfigurer`, `AdminInicialService implements ApplicationRunner` e `ChaveIdempotenciaId implements Serializable`.
- Os controllers só conhecem os métodos públicos dos serviços, sem saber como o banco é consultado.

### Associação e composição

- **Associação entre entidades**: `Recebimento` está ligado a um `Cliente` e a um `Responsavel`, e `Saida` a um `Fornecedor` e a um `Responsavel` (`@ManyToOne`). `Cliente` e `Fornecedor` também guardam o responsável pelo cadastro.
- **Composição por injeção de dependência**: os serviços recebem outros objetos pelo construtor. `RecebimentoService` usa `RecebimentoRepository`, `ClienteService` e `ResponsavelService`.
- **Chave composta**: `ChaveIdempotencia` contém um objeto `ChaveIdempotenciaId` (`@EmbeddedId`) com a chave e a rota.

### Records (objetos imutáveis)

Os DTOs são `record`s do Java, objetos imutáveis com construtor, getters, `equals`, `hashCode` e `toString` gerados automaticamente: `ClienteRequest`, `ClienteResponse`, `SaidaRequest`, `HistoricoResponse`, `RelatorioResponse` e outros. `ErroApiResponse` tem um record interno, `CampoComErro`.

### Membros estáticos e classes utilitárias

- `Dinheiro`, `Periodo` e `PadraoDeBusca` são classes `final` com construtor privado e só métodos `static`, como `Dinheiro.duasCasas(...)` para arredondar valores.
- `IdempotenciaService` tem uma classe interna `private static`, `ChaveJaReservadaException`.

### Tratamento de exceções

As regras de negócio lançam exceções próprias, como `throw new RegraDeNegocioException(...)`, e um único ponto, `TratadorDeErros` (`@RestControllerAdvice`), transforma cada uma numa resposta HTTP padronizada.

## Site

O sistema está no ar em **https://gfinance-0y13.onrender.com**.

O site usa dados reais do negócio, por isso o acesso é protegido por usuário e senha, e as credenciais não são divulgadas. Para ver o sistema funcionando, rode o projeto localmente com os dados de demonstração, como mostrado abaixo.

O servidor é gratuito e desliga quando fica sem uso. O primeiro acesso pode levar cerca de um minuto.

## Como rodar

### Demonstração rápida (sem backend)

O aplicativo tem um modo com dados fictícios em memória. Não precisa de banco nem de servidor.

Requisito: [Node.js](https://nodejs.org/) 20 ou mais recente.

1. Em `mobile/src/constants/config.ts`, mude todos os valores de `MODULOS_REAIS` para `false`.
2. No terminal:
   ```bash
   cd mobile
   npm install
   npx expo start --web
   ```
3. O navegador abre o sistema. Para entrar, use qualquer usuário e a senha `teste12345`.

Os dados de demonstração são apagados sempre que a página é recarregada.

Para abrir no Android, rode `npx expo start` e leia o QR code com o aplicativo Expo Go.

### Projeto completo (backend + banco)

Requisitos: Java 21 e PostgreSQL 17 ou 18.

1. Defina as variáveis de ambiente `DB_USER` e `DB_PASSWORD` com o usuário e a senha que a aplicação vai usar no banco.
2. Crie o usuário e os bancos locais (só na primeira vez, no Windows):
   ```powershell
   cd backend\backend
   powershell -ExecutionPolicy Bypass -File .\ops\local\preparar-postgres-local.ps1
   ```
3. Defina `ADMIN_USERNAME` e `ADMIN_PASSWORD` (mínimo de 10 caracteres) para criar o primeiro login e `SPRING_PROFILES_ACTIVE=dev`.
4. Suba a API:
   ```powershell
   .\mvnw.cmd spring-boot:run
   ```
   As tabelas são criadas pelo Flyway na primeira execução. A API fica em `http://localhost:8080`.
5. Para usar o aplicativo com a API local, mantenha `MODULOS_REAIS` como `true`, copie `mobile/.env.example` para `mobile/.env`, coloque `API_PROXY_TARGET=http://localhost:8080` e rode `npx expo start --web` dentro de `mobile`.

### Testes

```powershell
cd backend\backend
.\mvnw.cmd clean verify
```

Os testes usam apenas o banco local `sgf_test` e nunca dados reais. Eles também rodam no GitHub Actions a cada envio.

## Estrutura do repositório

```
backend/backend/   API REST em Spring Boot, migrações do banco e scripts de operação
mobile/            Aplicativo Android e site (React Native + Expo)
.github/workflows/ Testes automáticos e backup diário do banco
```

## Documentação

- [Backend: configuração, perfis e backup](backend/backend/README.md)
- [Contrato da API](backend/backend/API.md)
- [Hospedagem](backend/backend/ops/HOSPEDAGEM.md)
- [Aplicativo](mobile/README.md)
