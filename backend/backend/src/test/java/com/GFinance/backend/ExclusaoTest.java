package com.GFinance.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ExclusaoTest extends TesteDeIntegracao {

    private static final String HOJE = LocalDate.now(ZoneId.of("America/Sao_Paulo")).toString();
    private static final String SENHA = "senha-de-exclusao-de-teste";

    private Sessao sessao;

    @BeforeEach
    void entrarNoSistema() throws Exception {
        sessao = entrar();
    }

    private static String pedido(String senha, boolean registros, boolean relatorios) {
        return "{\"password\":\"" + senha + "\",\"deleteRecords\":" + registros
                + ",\"deleteReports\":" + relatorios + ",\"responsibleId\":" + RESPONSAVEL_ATIVO + "}";
    }

    private int contarHistorico(String tipo, String acao) {
        return jdbc.queryForObject("SELECT count(*) FROM historico WHERE tipo_registro = ? AND acao = ?",
                Integer.class, tipo, acao);
    }

    @Test
    void semMarcarNadaSaiSoOClienteEAsEntradasContinuamNosRelatorios() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Some", "100");
        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "40", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(post("/api/clients/" + cliente + "/delete"), sessao).content(pedido(SENHA, false, false)))
                .andExpect(status().isNoContent());

        mvc.perform(logado(get("/api/clients/" + cliente), sessao)).andExpect(status().isNotFound());
        assertThat(contar("recebimento")).isEqualTo(1);
        mvc.perform(logado(get("/api/receipts"), sessao))
                .andExpect(jsonPath("$[0].clientName").value("Cliente excluído"))
                .andExpect(jsonPath("$[0].amount").value(40.0));
        mvc.perform(logado(get("/api/reports/period").param("startDate", HOJE).param("endDate", HOJE), sessao))
                .andExpect(jsonPath("$.totalReceipts").value(40.0));
        assertThat(contarHistorico("CLIENTE", "INCLUSAO")).isEqualTo(1);
        assertThat(contarHistorico("CLIENTE", "EXCLUSAO")).isEqualTo(1);
        // Tirar o dono da entrada não vira uma "edição" no histórico.
        assertThat(contarHistorico("RECEBIMENTO", "EDICAO")).isZero();

        mvc.perform(logado(get("/api/activities"), sessao)).andExpect(status().isOk());
    }

    @Test
    void marcandoAsDuasCaixasApagaEntradasEHistorico() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Tudo", "100");
        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "40", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(post("/api/clients/" + cliente + "/delete"), sessao).content(pedido(SENHA, true, true)))
                .andExpect(status().isNoContent());

        assertThat(contar("recebimento")).isZero();
        assertThat(contarHistorico("CLIENTE", "INCLUSAO")).isZero();
        assertThat(contarHistorico("RECEBIMENTO", "INCLUSAO")).isZero();
        assertThat(contarHistorico("CLIENTE", "EXCLUSAO")).isEqualTo(1);
        mvc.perform(logado(get("/api/reports/period").param("startDate", HOJE).param("endDate", HOJE), sessao))
                .andExpect(jsonPath("$.totalReceipts").value(0.0));
    }

    @Test
    void fornecedorSoComRelatoriosApagaAsSaidasEMantemOHistorico() throws Exception {
        long fornecedor = criarFornecedor(sessao, "Fornecedor Some");
        mvc.perform(logado(post("/api/outflows"), sessao).content(saida(fornecedor, "25", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(post("/api/suppliers/" + fornecedor + "/delete"), sessao)
                        .content(pedido(SENHA, false, true)))
                .andExpect(status().isNoContent());

        assertThat(contar("saida")).isZero();
        assertThat(contar("fornecedor")).isZero();
        assertThat(contarHistorico("FORNECEDOR", "INCLUSAO")).isEqualTo(1);
        assertThat(contarHistorico("SAIDA", "INCLUSAO")).isEqualTo(1);
        assertThat(contarHistorico("FORNECEDOR", "EXCLUSAO")).isEqualTo(1);
    }

    @Test
    void fornecedorSemMarcarNadaMantemAsSaidasSemDono() throws Exception {
        long fornecedor = criarFornecedor(sessao, "Fornecedor Fica");
        mvc.perform(logado(post("/api/outflows"), sessao).content(saida(fornecedor, "25", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(post("/api/suppliers/" + fornecedor + "/delete"), sessao)
                        .content(pedido(SENHA, false, false)))
                .andExpect(status().isNoContent());

        mvc.perform(logado(get("/api/outflows"), sessao))
                .andExpect(jsonPath("$[0].supplierName").value("Fornecedor excluído"));
        assertThat(contarHistorico("SAIDA", "EDICAO")).isZero();
    }

    @Test
    void senhaErradaNaoExcluiNada() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Protegido", "100");

        mvc.perform(logado(post("/api/clients/" + cliente + "/delete"), sessao).content(pedido("errada", true, true)))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[0].field").value("password"));
        mvc.perform(logado(post("/api/clients/" + cliente + "/delete"), sessao).content(pedido("", true, true)))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[0].field").value("password"));

        assertThat(contar("cliente")).isEqualTo(1);
        assertThat(contarHistorico("CLIENTE", "EXCLUSAO")).isZero();
    }

    @Test
    void excluirClienteQueNaoExisteResponde404() throws Exception {
        mvc.perform(logado(post("/api/clients/999999/delete"), sessao).content(pedido(SENHA, false, false)))
                .andExpect(status().isNotFound());
    }

    private static String pedidoDeLancamento(long responsavel) {
        return "{\"responsibleId\":" + responsavel + "}";
    }

    @Test
    void apagarUmaEntradaDevolveADividaETiraSoElaDosRelatorios() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Entrada", "100");
        long repetida = idDaResposta(mvc.perform(logado(post("/api/receipts"), sessao)
                .content(entrada(cliente, "40", HOJE))).andExpect(status().isCreated()).andReturn());
        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "25", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(post("/api/receipts/" + repetida + "/delete"), sessao).content(pedidoDeLancamento(RESPONSAVEL_ATIVO)))
                .andExpect(status().isNoContent());

        assertThat(contar("recebimento")).isEqualTo(1);
        mvc.perform(logado(get("/api/clients/" + cliente), sessao))
                .andExpect(jsonPath("$.pendingAmount").value(75.0));
        mvc.perform(logado(get("/api/reports/period").param("startDate", HOJE).param("endDate", HOJE), sessao))
                .andExpect(jsonPath("$.totalReceipts").value(25.0));
        assertThat(contarHistorico("RECEBIMENTO", "EXCLUSAO")).isEqualTo(1);
        mvc.perform(logado(get("/api/activities"), sessao)).andExpect(status().isOk());

        // De novo (ex.: a resposta se perdeu): avisa que já não existe e não repete o histórico.
        mvc.perform(logado(post("/api/receipts/" + repetida + "/delete"), sessao).content(pedidoDeLancamento(RESPONSAVEL_ATIVO)))
                .andExpect(status().isNotFound());
        assertThat(contarHistorico("RECEBIMENTO", "EXCLUSAO")).isEqualTo(1);
    }

    @Test
    void apagarUmaSaidaTiraSoElaDoTotalPago() throws Exception {
        long fornecedor = criarFornecedor(sessao, "Fornecedor Saida");
        long repetida = idDaResposta(mvc.perform(logado(post("/api/outflows"), sessao)
                .content(saida(fornecedor, "30", HOJE))).andExpect(status().isCreated()).andReturn());
        mvc.perform(logado(post("/api/outflows"), sessao).content(saida(fornecedor, "12", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(post("/api/outflows/" + repetida + "/delete"), sessao).content(pedidoDeLancamento(RESPONSAVEL_ATIVO)))
                .andExpect(status().isNoContent());

        assertThat(contar("saida")).isEqualTo(1);
        mvc.perform(logado(get("/api/suppliers/" + fornecedor), sessao))
                .andExpect(jsonPath("$.totalPaid").value(12.0));
        assertThat(contarHistorico("SAIDA", "EXCLUSAO")).isEqualTo(1);
    }

    @Test
    void lancamentoNaoSaiSemResponsavelAtivoNemSemLogin() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Firme", "100");
        long id = idDaResposta(mvc.perform(logado(post("/api/receipts"), sessao)
                .content(entrada(cliente, "40", HOJE))).andExpect(status().isCreated()).andReturn());

        mvc.perform(logado(post("/api/receipts/" + id + "/delete"), sessao).content(pedidoDeLancamento(responsavelInativo)))
                .andExpect(status().is(422));
        mvc.perform(logado(post("/api/receipts/" + id + "/delete"), sessao).content("{}"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[0].field").value("responsibleId"));
        mvc.perform(post("/api/receipts/" + id + "/delete")
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON).content(pedidoDeLancamento(RESPONSAVEL_ATIVO)))
                .andExpect(status().is4xxClientError());

        assertThat(contar("recebimento")).isEqualTo(1);
        assertThat(contarHistorico("RECEBIMENTO", "EXCLUSAO")).isZero();
    }
}
