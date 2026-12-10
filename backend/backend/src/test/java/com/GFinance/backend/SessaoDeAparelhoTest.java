package com.GFinance.backend;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.time.OffsetDateTime;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SessaoDeAparelhoTest extends TesteDeIntegracao {

    private String entrarNoAparelho() throws Exception {
        MvcResult resultado = mvc.perform(post("/api/auth/device-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", USUARIO_DE_TESTE, "password", SENHA_DE_TESTE,
                                "deviceName", "iPhone de teste"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(USUARIO_DE_TESTE))
                .andExpect(header().doesNotExist("Set-Cookie"))
                .andReturn();
        assertThat(resultado.getRequest().getSession(false)).as("o login do app não cria sessão HTTP").isNull();
        return JsonPath.read(corpo(resultado), "$.token");
    }

    @Test
    void loginDoAparelhoDevolveTokenQueVenceEm30Dias() throws Exception {
        MvcResult resultado = mvc.perform(post("/api/auth/device-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", USUARIO_DE_TESTE, "password", SENHA_DE_TESTE))))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andReturn();

        String token = JsonPath.read(corpo(resultado), "$.token");
        OffsetDateTime vence = OffsetDateTime.parse(JsonPath.read(corpo(resultado), "$.expiresAt"));
        assertThat(token).hasSizeGreaterThanOrEqualTo(43);
        assertThat(vence).isBetween(OffsetDateTime.now().plusDays(29), OffsetDateTime.now().plusDays(31));
    }

    @Test
    void bancoGuardaSoOHashDoToken() throws Exception {
        String token = entrarNoAparelho();

        String guardado = jdbc.queryForObject("SELECT token_hash FROM app_device_sessions", String.class);
        assertThat(guardado).hasSize(64).isNotEqualTo(token).doesNotContain(token);
        assertThat(jdbc.queryForObject("SELECT device_name FROM app_device_sessions", String.class))
                .isEqualTo("iPhone de teste");
    }

    @Test
    void tokenDaAcessoAConsultasEGravacoesSemCsrf() throws Exception {
        String token = entrarNoAparelho();

        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(USUARIO_DE_TESTE));

        mvc.perform(post("/api/clients")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Cliente Teste App\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isCreated())
                .andExpect(header().doesNotExist("Set-Cookie"));
    }

    @Test
    void tokenErradoResponde401() throws Exception {
        mvc.perform(get("/api/clients").header("Authorization", "Bearer token-que-nao-existe"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mvc.perform(post("/api/clients")
                        .header("Authorization", "Bearer token-que-nao-existe")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Nao Deve Gravar\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isUnauthorized());
        assertThat(contar("cliente")).isZero();
    }

    @Test
    void tokenVencidoResponde401() throws Exception {
        String token = entrarNoAparelho();
        jdbc.update("UPDATE app_device_sessions SET expires_at = LOCALTIMESTAMP - INTERVAL '1 minute'");

        mvc.perform(get("/api/clients").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void sairNoAparelhoRevogaOToken() throws Exception {
        String token = entrarNoAparelho();

        mvc.perform(post("/api/auth/device-logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/clients").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void cadaAparelhoTemOProprioToken() throws Exception {
        String primeiro = entrarNoAparelho();
        String segundo = entrarNoAparelho();
        assertThat(primeiro).isNotEqualTo(segundo);

        mvc.perform(post("/api/auth/device-logout").header("Authorization", "Bearer " + primeiro))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/clients").header("Authorization", "Bearer " + segundo))
                .andExpect(status().isOk());
    }

    @Test
    void usuarioDesativadoPerdeOAcessoNoAparelho() throws Exception {
        String token = entrarNoAparelho();
        jdbc.update("UPDATE app_users SET active = FALSE WHERE username = ?", USUARIO_DE_TESTE);

        mvc.perform(get("/api/clients").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void senhaErradaNoAppResponde401ESemToken() throws Exception {
        mvc.perform(post("/api/auth/device-login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", USUARIO_DE_TESTE, "password", "senha-errada-123"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(contar("app_device_sessions")).isZero();
    }

    @Test
    void loginDoSiteContinuaIgual() throws Exception {
        Sessao sessao = entrar();

        mvc.perform(logado(get("/api/auth/me"), sessao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(USUARIO_DE_TESTE));
    }

    @Test
    void corpoGrandeDemaisResponde413() throws Exception {
        Sessao sessao = entrar();
        String nomeEnorme = "a".repeat(70 * 1024);

        mvc.perform(logado(post("/api/clients"), sessao)
                        .content("{\"name\":\"" + nomeEnorme + "\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.status").value(413));
    }
}
