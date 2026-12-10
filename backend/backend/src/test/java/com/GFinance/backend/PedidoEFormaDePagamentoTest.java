package com.GFinance.backend;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PedidoEFormaDePagamentoTest extends TesteDeIntegracao {

    private static final String HOJE = LocalDate.now(ZoneId.of("America/Sao_Paulo")).toString();

    private static String entradaCom(long cliente, String forma) {
        return "{\"clientId\":" + cliente + ",\"amount\":10,\"date\":\"" + HOJE + "\",\"responsibleId\":"
                + RESPONSAVEL_ATIVO + (forma == null ? "" : ",\"paymentMethod\":\"" + forma + "\"") + "}";
    }

    @Test
    void leoEstaEntreOsResponsaveis() {
        Integer leo = jdbc.queryForObject(
                "SELECT count(*) FROM responsavel WHERE nome = 'Leo' AND ativo", Integer.class);
        assertThat(leo).isEqualTo(1);
    }

    @Test
    void entradaGuardaPixOuDinheiroEContinuaOpcional() throws Exception {
        Sessao sessao = entrar();
        long cliente = criarCliente(sessao, "Cliente Forma", "0");

        mvc.perform(logado(post("/api/receipts"), sessao).content(entradaCom(cliente, "PIX")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentMethod").value("PIX"));
        mvc.perform(logado(post("/api/receipts"), sessao).content(entradaCom(cliente, "CASH")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentMethod").value("CASH"));
        mvc.perform(logado(post("/api/receipts"), sessao).content(entradaCom(cliente, null)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentMethod").value(nullValue()));

        assertThat(jdbc.queryForList("SELECT forma_pagamento FROM recebimento ORDER BY id_recebimento", String.class))
                .containsExactly("PIX", "CASH", null);
    }

    @Test
    void formaDePagamentoInvalidaResponde400SemGravar() throws Exception {
        Sessao sessao = entrar();
        long cliente = criarCliente(sessao, "Cliente Forma Invalida", "0");

        mvc.perform(logado(post("/api/receipts"), sessao).content(entradaCom(cliente, "CHEQUE")))
                .andExpect(status().isBadRequest());
        assertThat(contar("recebimento")).isZero();
    }

    @Test
    void pedidoEAnotadoEListadoDoMaisNovoParaOMaisAntigo() throws Exception {
        Sessao sessao = entrar();
        long cliente = criarCliente(sessao, "Cliente Pedidos", "0");

        mvc.perform(logado(post("/api/clients/" + cliente + "/orders"), sessao)
                        .content("{\"description\":\"  2 bolos de chocolate  \",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.description").value("2 bolos de chocolate"))
                .andExpect(jsonPath("$.responsibleName").isNotEmpty())
                .andExpect(jsonPath("$.dateTime").isNotEmpty());
        mvc.perform(logado(post("/api/clients/" + cliente + "/orders"), sessao)
                        .content("{\"description\":\"1 torta\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isCreated());

        mvc.perform(logado(get("/api/clients/" + cliente + "/orders"), sessao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].description").value("1 torta"));
    }

    @Test
    void pedidoVazioOuDeClienteInexistenteNaoEGravado() throws Exception {
        Sessao sessao = entrar();
        long cliente = criarCliente(sessao, "Cliente Pedido Vazio", "0");

        mvc.perform(logado(post("/api/clients/" + cliente + "/orders"), sessao)
                        .content("{\"description\":\"   \",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("description"));
        mvc.perform(logado(post("/api/clients/999999/orders"), sessao)
                        .content("{\"description\":\"x\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isNotFound());
        assertThat(contar("pedido")).isZero();
    }

    @Test
    void responsavelInativoNaoAnotaPedido() throws Exception {
        Sessao sessao = entrar();
        long cliente = criarCliente(sessao, "Cliente Inativo", "0");

        mvc.perform(logado(post("/api/clients/" + cliente + "/orders"), sessao)
                        .content("{\"description\":\"x\",\"responsibleId\":" + responsavelInativo + "}"))
                .andExpect(status().is4xxClientError());
        assertThat(contar("pedido")).isZero();
    }

    @Test
    void excluirClienteLevaOsPedidosJunto() throws Exception {
        Sessao sessao = entrar();
        long cliente = criarCliente(sessao, "Cliente Com Pedido", "0");
        mvc.perform(logado(post("/api/clients/" + cliente + "/orders"), sessao)
                        .content("{\"description\":\"bolo\",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().isCreated());

        mvc.perform(logado(post("/api/clients/" + cliente + "/delete"), sessao)
                        .content("{\"password\":\"senha-de-exclusao-de-teste\",\"deleteRecords\":false,"
                                + "\"deleteReports\":false,\"responsibleId\":" + RESPONSAVEL_ATIVO + "}"))
                .andExpect(status().is2xxSuccessful());
        assertThat(contar("pedido")).isZero();
    }

    @Test
    void pedidosExigemLogin() throws Exception {
        mvc.perform(get("/api/clients/1/orders")).andExpect(status().isUnauthorized());
    }
}
