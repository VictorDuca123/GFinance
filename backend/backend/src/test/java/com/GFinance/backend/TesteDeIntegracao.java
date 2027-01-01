package com.GFinance.backend;

import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class TesteDeIntegracao {

    protected static final String BANCO_DE_TESTE = "sgf_test";
    protected static final String USUARIO_DE_TESTE = "admin-teste";
    protected static final String SENHA_DE_TESTE = "Teste-" + UUID.randomUUID();
    protected static final long RESPONSAVEL_ATIVO = 1L;

    private static String hashDaSenhaDeTeste;

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected JdbcTemplate jdbc;

    @Autowired
    protected JsonMapper jsonMapper;

    @Autowired
    private PasswordEncoder passwordEncoder;

    protected long responsavelInativo;

    @DynamicPropertySource
    static void usarSomenteBancoDeTeste(DynamicPropertyRegistry registro) {
        registro.add("spring.datasource.url",
                () -> "jdbc:postgresql://localhost:5432/" + BANCO_DE_TESTE);
        registro.add("spring.flyway.user", () -> System.getenv("DB_USER"));
        registro.add("spring.flyway.password", () -> System.getenv("DB_PASSWORD"));
        registro.add("gfinance.admin.username", () -> USUARIO_DE_TESTE);
        registro.add("gfinance.admin.password", () -> SENHA_DE_TESTE);
    }

    @BeforeEach
    void prepararBancoDeTeste() {
        String bancoConectado = jdbc.queryForObject("SELECT current_database()", String.class);
        assertThat(bancoConectado)
                .as("Os testes só podem apagar dados de um banco terminado em _test")
                .isEqualTo(BANCO_DE_TESTE)
                .endsWith("_test");

        jdbc.update("DELETE FROM idempotency_keys");
        jdbc.update("DELETE FROM historico");
        jdbc.update("DELETE FROM duplicado_mantido");
        jdbc.update("DELETE FROM recebimento");
        jdbc.update("DELETE FROM saida");
        jdbc.update("DELETE FROM pedido");
        jdbc.update("DELETE FROM cliente");
        jdbc.update("DELETE FROM fornecedor");

        jdbc.update("INSERT INTO responsavel (nome, ativo) VALUES ('Responsavel Inativo Teste', FALSE) "
                + "ON CONFLICT (nome) DO NOTHING");
        responsavelInativo = jdbc.queryForObject(
                "SELECT id_responsavel FROM responsavel WHERE nome = 'Responsavel Inativo Teste'", Long.class);

        if (hashDaSenhaDeTeste == null) {
            hashDaSenhaDeTeste = passwordEncoder.encode(SENHA_DE_TESTE);
        }
        jdbc.update("DELETE FROM app_device_sessions");
        jdbc.update("DELETE FROM app_users WHERE username <> ?", USUARIO_DE_TESTE);
        int atualizados = jdbc.update("UPDATE app_users SET password_hash = ?, active = TRUE, failed_attempts = 0, "
                + "locked_until = NULL WHERE username = ?", hashDaSenhaDeTeste, USUARIO_DE_TESTE);
        if (atualizados == 0) {
            jdbc.update("INSERT INTO app_users (username, password_hash) VALUES (?, ?)",
                    USUARIO_DE_TESTE, hashDaSenhaDeTeste);
        }
    }

    protected record Sessao(MockHttpSession http, String tokenCsrf) {
    }

    protected Sessao entrar() throws Exception {
        MvcResult resultado = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", USUARIO_DE_TESTE, "password", SENHA_DE_TESTE))))
                .andExpect(status().isNoContent())
                .andReturn();
        MockHttpSession sessao = (MockHttpSession) resultado.getRequest().getSession(false);
        Cookie tokenCsrf = resultado.getResponse().getCookie("XSRF-TOKEN");
        assertThat(sessao).isNotNull();
        assertThat(tokenCsrf).isNotNull();
        return new Sessao(sessao, tokenCsrf.getValue());
    }

    protected MockHttpServletRequestBuilder logado(MockHttpServletRequestBuilder pedido, Sessao sessao) {
        return pedido.session(sessao.http())
                .cookie(new Cookie("XSRF-TOKEN", sessao.tokenCsrf()))
                .header("X-XSRF-TOKEN", sessao.tokenCsrf())
                .contentType(MediaType.APPLICATION_JSON);
    }

    protected String json(Object valor) {
        return jsonMapper.writeValueAsString(valor);
    }

    protected static String corpo(MvcResult resultado) throws Exception {
        return resultado.getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    protected static long idDaResposta(MvcResult resultado) throws Exception {
        return ((Number) JsonPath.read(corpo(resultado), "$.id")).longValue();
    }

    protected long criarCliente(Sessao sessao, String nome, String totalAReceber) throws Exception {
        MvcResult resultado = mvc.perform(logado(post("/api/clients"), sessao)
                        .content("{\"name\":\"" + nome + "\",\"totalToReceive\":" + totalAReceber
                                + ",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        return idDaResposta(resultado);
    }

    protected long criarFornecedor(Sessao sessao, String nome) throws Exception {
        MvcResult resultado = mvc.perform(logado(post("/api/suppliers"), sessao)
                        .content("{\"name\":\"" + nome + "\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        return idDaResposta(resultado);
    }

    protected static String entrada(long clienteId, String valor, String data) {
        return "{\"clientId\":" + clienteId + ",\"amount\":" + valor + ",\"date\":\"" + data
                + "\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}";
    }

    protected static String saida(long fornecedorId, String valor, String data) {
        return "{\"supplierId\":" + fornecedorId + ",\"amount\":" + valor + ",\"date\":\"" + data
                + "\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}";
    }

    protected int contar(String tabela) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + tabela, Integer.class);
    }
}
