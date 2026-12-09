package com.GFinance.backend.config;

import jakarta.servlet.ServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LimiteDeCorpoFilterTest {

    private static final int LIMITE = 100;
    private final LimiteDeCorpoFilter filtro = new LimiteDeCorpoFilter(LIMITE, JsonMapper.builder().build());

    @Test
    void corpoDeclaradoAcimaDoLimiteResponde413SemLer() throws Exception {
        MockHttpServletRequest pedido = new MockHttpServletRequest("POST", "/api/clients");
        pedido.setContent(new byte[LIMITE + 1]);
        MockHttpServletResponse resposta = new MockHttpServletResponse();
        MockFilterChain cadeia = new MockFilterChain();

        filtro.doFilter(pedido, resposta, cadeia);

        assertThat(resposta.getStatus()).isEqualTo(413);
        assertThat(resposta.getContentAsString()).contains("\"status\":413");
        assertThat(cadeia.getRequest()).isNull();
    }

    @Test
    void corpoDentroDoLimitePassa() throws Exception {
        MockHttpServletRequest pedido = new MockHttpServletRequest("POST", "/api/clients");
        pedido.setContent(new byte[LIMITE]);
        MockFilterChain cadeia = new MockFilterChain();

        filtro.doFilter(pedido, new MockHttpServletResponse(), cadeia);

        assertThat(cadeia.getRequest()).isNotNull();
    }

    @Test
    void corpoSemTamanhoDeclaradoECortadoAoPassarDoLimite() throws Exception {
        MockHttpServletRequest pedido = new MockHttpServletRequest("POST", "/api/clients") {
            @Override
            public long getContentLengthLong() {
                return -1; // envio em partes (chunked): o tamanho só se sabe lendo
            }
        };
        pedido.setContent(new byte[LIMITE * 3]);
        MockFilterChain cadeia = new MockFilterChain();

        filtro.doFilter(pedido, new MockHttpServletResponse(), cadeia);

        ServletRequest repassado = cadeia.getRequest();
        assertThat(repassado).isNotNull();
        assertThatThrownBy(() -> repassado.getInputStream().readAllBytes()).isInstanceOf(IOException.class);
    }

    @Test
    void siteNaoEAfetado() throws Exception {
        MockHttpServletRequest pedido = new MockHttpServletRequest("POST", "/qualquer-pagina");
        pedido.setContent(new byte[LIMITE * 3]);
        MockFilterChain cadeia = new MockFilterChain();

        filtro.doFilter(pedido, new MockHttpServletResponse(), cadeia);

        assertThat(cadeia.getRequest()).isSameAs(pedido);
    }
}
