package com.GFinance.backend.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;

class LimiteDeRequisicoesFilterTest {

    private final AtomicLong agora = new AtomicLong(1_000_000);
    private final LimiteDeRequisicoesFilter filtro =
            new LimiteDeRequisicoesFilter(2, 3, JsonMapper.builder().build(), agora::get);

    private MockHttpServletResponse enviar(String metodo, String caminho, String ip) throws Exception {
        MockHttpServletRequest pedido = new MockHttpServletRequest(metodo, caminho);
        pedido.setRemoteAddr(ip);
        MockHttpServletResponse resposta = new MockHttpServletResponse();
        filtro.doFilter(pedido, resposta, new MockFilterChain());
        return resposta;
    }

    @Test
    void loginPassaDoLimiteResponde429NoFormatoDaApi() throws Exception {
        assertThat(enviar("POST", "/api/auth/login", "10.0.0.1").getStatus()).isEqualTo(200);
        assertThat(enviar("POST", "/api/auth/device-login", "10.0.0.1").getStatus()).isEqualTo(200);

        MockHttpServletResponse bloqueada = enviar("POST", "/api/auth/login", "10.0.0.1");

        assertThat(bloqueada.getStatus()).isEqualTo(429);
        assertThat(bloqueada.getContentType()).startsWith("application/json");
        assertThat(bloqueada.getContentAsString()).contains("\"status\":429").contains("\"errors\":[]");
        assertThat(bloqueada.getHeader("Retry-After")).isEqualTo("60");
    }

    @Test
    void gravacoesTemLimiteProprio() throws Exception {
        for (int i = 0; i < 3; i++) {
            assertThat(enviar("POST", "/api/clients", "10.0.0.2").getStatus()).isEqualTo(200);
        }
        assertThat(enviar("PUT", "/api/clients/1", "10.0.0.2").getStatus()).isEqualTo(429);
        // O limite de gravações não gasta as tentativas de login.
        assertThat(enviar("POST", "/api/auth/login", "10.0.0.2").getStatus()).isEqualTo(200);
    }

    @Test
    void consultasESiteNaoSaoLimitados() throws Exception {
        for (int i = 0; i < 20; i++) {
            assertThat(enviar("GET", "/api/clients", "10.0.0.3").getStatus()).isEqualTo(200);
            assertThat(enviar("GET", "/clientes", "10.0.0.3").getStatus()).isEqualTo(200);
        }
    }

    @Test
    void cadaIpTemASuaConta() throws Exception {
        enviar("POST", "/api/auth/login", "10.0.0.4");
        enviar("POST", "/api/auth/login", "10.0.0.4");
        assertThat(enviar("POST", "/api/auth/login", "10.0.0.4").getStatus()).isEqualTo(429);

        assertThat(enviar("POST", "/api/auth/login", "10.0.0.5").getStatus()).isEqualTo(200);
    }

    @Test
    void depoisDeUmMinutoLiberaDeNovo() throws Exception {
        enviar("POST", "/api/auth/login", "10.0.0.6");
        enviar("POST", "/api/auth/login", "10.0.0.6");
        agora.addAndGet(30_000);
        MockHttpServletResponse bloqueada = enviar("POST", "/api/auth/login", "10.0.0.6");
        assertThat(bloqueada.getStatus()).isEqualTo(429);
        assertThat(bloqueada.getHeader("Retry-After")).isEqualTo("30");

        agora.addAndGet(LimiteDeRequisicoesFilter.JANELA_MS);

        assertThat(enviar("POST", "/api/auth/login", "10.0.0.6").getStatus()).isEqualTo(200);
    }
}
