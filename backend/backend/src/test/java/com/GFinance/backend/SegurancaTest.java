package com.GFinance.backend;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SegurancaTest extends TesteDeIntegracao {

    static final String POLITICA_DE_CONTEUDO = "default-src 'self'; script-src 'self'; "
            + "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; "
            + "connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

    @ParameterizedTest
    @ValueSource(strings = {"/api/auth/me", "/api/clients", "/api/suppliers", "/api/receipts", "/api/outflows",
            "/api/responsibles", "/api/activities", "/api/reports/monthly", "/api/nao-existe"})
    void rotasDaApiSemLoginRespondem401EmJson(String rota) throws Exception {
        mvc.perform(get(rota))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.errors").isArray());
    }

    @Test
    void gravacaoSemTokenCsrfResponde403() throws Exception {
        Sessao sessao = entrar();

        mvc.perform(post("/api/clients")
                        .session(sessao.http())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Sem CSRF\",\"responsibleId\":1}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void gravacaoComTokenCsrfErradoResponde403() throws Exception {
        Sessao sessao = entrar();

        mvc.perform(post("/api/clients")
                        .session(sessao.http())
                        .cookie(new jakarta.servlet.http.Cookie("XSRF-TOKEN", sessao.tokenCsrf()))
                        .header("X-XSRF-TOKEN", "token-inventado")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Token errado\",\"responsibleId\":1}"))
                .andExpect(status().isForbidden());
        org.assertj.core.api.Assertions.assertThat(contar("cliente")).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"/", "/clientes", "/api/clients"})
    void todasAsRespostasTrazemOsCabecalhosDeSeguranca(String rota) throws Exception {
        mvc.perform(get(rota))
                .andExpect(header().string("Content-Security-Policy", POLITICA_DE_CONTEUDO))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().string("X-Robots-Tag", "noindex"))
                .andExpect(header().string("X-Frame-Options", "DENY"));
    }

    @Test
    void hstsForaDoDevSaiEmConexaoHttps() throws Exception {
        mvc.perform(get("/").secure(true))
                .andExpect(header().string("Strict-Transport-Security", "max-age=31536000 ; includeSubDomains"));
        mvc.perform(get("/").secure(false))
                .andExpect(header().doesNotExist("Strict-Transport-Security"));
    }

    @Test
    void semCorsForaDoDev() throws Exception {
        mvc.perform(options("/api/clients")
                        .header("Origin", "http://localhost:8081")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    @Test
    void swaggerDesligadoForaDoDev() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("openapi"))));
    }

    @Test
    void respostasDaApiNaoVaoParaCache() throws Exception {
        mvc.perform(get("/api/clients"))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")));
    }
}
