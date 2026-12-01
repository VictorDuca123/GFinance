package com.GFinance.backend;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.ActiveProfiles;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ActiveProfiles({"test", "dev"})
class CorsDesenvolvimentoTest extends TesteDeIntegracao {

    @Test
    void noDevLiberaSomenteOAppEmLocalhost8081ComCredenciais() throws Exception {
        mvc.perform(options("/api/receipts")
                        .header("Origin", "http://localhost:8081")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "content-type,x-xsrf-token,idempotency-key"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:8081"))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
    }

    @Test
    void noDevRecusaOutrasOrigens() throws Exception {
        mvc.perform(options("/api/receipts")
                        .header("Origin", "http://site-estranho.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    @Test
    void noDevNaoEnviaHsts() throws Exception {
        mvc.perform(get("/").secure(true))
                .andExpect(header().doesNotExist("Strict-Transport-Security"));
    }
}
