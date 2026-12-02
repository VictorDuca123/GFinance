package com.GFinance.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ValidacaoTest extends TesteDeIntegracao {

    private static final String HOJE = LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).toString();

    private Sessao sessao;

    @BeforeEach
    void entrarNoSistema() throws Exception {
        sessao = entrar();
    }

    @Test
    void clienteComNomeVazioETotalNegativoResponde422ComOsDoisCampos() throws Exception {
        mvc.perform(logado(post("/api/clients"), sessao)
                        .content("{\"name\":\"\",\"totalToReceive\":-5,\"responsibleId\":1}"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.status").value(422))
                .andExpect(jsonPath("$.errors[*].field").value(containsInAnyOrder("name", "totalToReceive")));
    }

    @Test
    void textoAcimaDoTamanhoMaximoResponde422() throws Exception {
        String nomeGrande = "x".repeat(151);
        mvc.perform(logado(post("/api/clients"), sessao)
                        .content("{\"name\":\"" + nomeGrande + "\",\"responsibleId\":1}"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[*].field").value(hasItem("name")));
    }

    @Test
    void responsavelInativoOuInexistenteResponde422NoCampoResponsibleId() throws Exception {
        for (long responsavel : new long[]{responsavelInativo, 999_999L}) {
            mvc.perform(logado(post("/api/clients"), sessao)
                            .content("{\"name\":\"Cliente\",\"responsibleId\":" + responsavel + "}"))
                    .andExpect(status().is(422))
                    .andExpect(jsonPath("$.errors[0].field").value("responsibleId"));
        }
        assertThat(contar("cliente")).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"-10", "10.555"})
    void entradaComValorNegativoOuComTresCasasResponde422(String valor) throws Exception {
        long cliente = criarCliente(sessao, "Cliente", "100");

        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, valor, HOJE)))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[0].field").value("amount"));
        assertThat(contar("recebimento")).isZero();
    }

    @Test
    void entradaSemValorRecebidoESemPendenteResponde422() throws Exception {
        long cliente = criarCliente(sessao, "Cliente", "100");

        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "0", HOJE)))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.message").value("Informe o valor recebido ou o valor pendente."));
        assertThat(contar("recebimento")).isZero();
    }

    @Test
    void saidaSemFornecedorResponde422() throws Exception {
        mvc.perform(logado(post("/api/outflows"), sessao)
                        .content("{\"amount\":10,\"date\":\"" + HOJE + "\",\"responsibleId\":1}"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[0].field").value("supplierId"));
    }

    @Test
    void dadoMalformadoResponde400() throws Exception {
        mvc.perform(logado(post("/api/clients"), sessao)
                        .content("{\"name\":\"X\",\"totalToReceive\":\"abc\",\"responsibleId\":1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
        mvc.perform(logado(post("/api/receipts"), sessao)
                        .content("{\"clientId\":1,\"amount\":10,\"date\":\"30/11/2026\",\"responsibleId\":1}"))
                .andExpect(status().isBadRequest());
        mvc.perform(logado(post("/api/clients"), sessao).content("{ isto não é json"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void registroInexistenteResponde404() throws Exception {
        mvc.perform(logado(get("/api/clients/999999"), sessao))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
        mvc.perform(logado(put("/api/clients/999999"), sessao)
                        .content("{\"name\":\"X\",\"responsibleId\":1}"))
                .andExpect(status().isNotFound());
        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(999_999L, "10", HOJE)))
                .andExpect(status().isNotFound());
    }

    @Test
    void metodoNaoPermitidoResponde405EmJson() throws Exception {
        long cliente = criarCliente(sessao, "Cliente", "10");

        mvc.perform(logado(delete("/api/clients/" + cliente), sessao))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405));
    }

    @Test
    void errosNuncaExpoemDetalhesInternos() throws Exception {
        String resposta = corpo(mvc.perform(logado(post("/api/clients"), sessao)
                        .content("{\"name\":\"X\",\"totalToReceive\":\"abc\",\"responsibleId\":1}"))
                .andReturn());

        assertThat(resposta).doesNotContain("Exception", "at com.", "SQL", "jackson", "tools.");
    }
}
