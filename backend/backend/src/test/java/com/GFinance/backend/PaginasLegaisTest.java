package com.GFinance.backend;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** /privacidade, /termos e /suporte abrem sem login (a Apple e a LGPD exigem que sejam públicas). */
class PaginasLegaisTest extends TesteDeIntegracao {

    @ParameterizedTest
    @ValueSource(strings = {"/privacidade", "/termos", "/suporte"})
    void paginaAbreSemLoginComOsCabecalhosDeSeguranca(String rota) throws Exception {
        mvc.perform(get(rota))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_HTML))
                .andExpect(content().string(containsString("GFinance")))
                .andExpect(content().string(containsString("a definir")))
                .andExpect(header().exists("Content-Security-Policy"));
    }
}
