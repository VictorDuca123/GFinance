package com.GFinance.backend;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SiteWebTest extends TesteDeIntegracao {

    private static final String MARCA_DA_PAGINA = "SITE-DE-TESTE";
    private static final String CACHE_LONGO = "max-age=31536000, public, immutable";

    @ParameterizedTest
    @ValueSource(strings = {"/index.html", "/clientes", "/clientes/5/editar", "/recebimentos/novo"})
    void paginaERotasDoAppDevolvemOIndexSemCache(String rota) throws Exception {
        mvc.perform(get(rota))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_HTML))
                .andExpect(content().string(containsString(MARCA_DA_PAGINA)))
                .andExpect(header().string("Cache-Control", "no-cache"));
    }

    @Test
    void enderecoRaizEntregaAPaginaDoApp() throws Exception {
        mvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(forwardedUrl("index.html"));
    }

    @Test
    void arquivoExistenteEhEntreguePrimeiro() throws Exception {
        mvc.perform(get("/_expo/static/js/web/entry-teste123.js"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("textContent")))
                .andExpect(content().string(not(containsString(MARCA_DA_PAGINA))))
                .andExpect(header().string("Cache-Control", CACHE_LONGO));
        mvc.perform(get("/assets/fontes/Inter.teste123.ttf"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", CACHE_LONGO));
        mvc.perform(get("/favicon.ico"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-cache"));
    }

    @Test
    void arquivoVersionadoInexistenteResponde404EmVezDoIndex() throws Exception {
        mvc.perform(get("/_expo/static/js/web/nao-existe.js"))
                .andExpect(status().isNotFound())
                .andExpect(content().string(not(containsString(MARCA_DA_PAGINA))));
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api", "/api/nao-existe", "/api/clients/1/nao-existe"})
    void rotaDaApiInexistenteResponde404EmJsonNuncaOIndex(String rota) throws Exception {
        Sessao sessao = entrar();

        mvc.perform(logado(get(rota), sessao))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(content().string(not(containsString(MARCA_DA_PAGINA))));
    }

    @Test
    void arquivoDeConfiguracaoNaoEhExposto() throws Exception {
        mvc.perform(get("/application.properties"))
                .andExpect(content().string(not(containsString("spring.datasource"))));
    }
}
