package com.GFinance.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PendenteDoClienteTest extends TesteDeIntegracao {

    private static final String HOJE = LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).toString();

    private Sessao sessao;

    @BeforeEach
    void entrarNoSistema() throws Exception {
        sessao = entrar();
    }

    private void conferirCliente(long cliente, double recebido, double pendente) throws Exception {
        mvc.perform(logado(get("/api/clients/" + cliente), sessao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalToReceive").value(100.0))
                .andExpect(jsonPath("$.totalReceived").value(recebido))
                .andExpect(jsonPath("$.pendingAmount").value(pendente));
    }

    @Test
    void totalCemComEntradasDeCinquentaEOitentaTerminaComPendenteZero() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Pendente", "100");
        conferirCliente(cliente, 0.0, 100.0);

        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "50", HOJE)))
                .andExpect(status().isCreated());
        conferirCliente(cliente, 50.0, 50.0);

        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "80", HOJE)))
                .andExpect(status().isCreated());
        conferirCliente(cliente, 130.0, 0.0);
    }

    @Test
    void listaTrazItemsETotalPendenteSemContarCreditoDeQuemPagouAMais() throws Exception {
        long pagouAMais = criarCliente(sessao, "Pagou a Mais", "100");
        criarCliente(sessao, "Deve Vinte", "20");
        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(pagouAMais, "130", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(get("/api/clients"), sessao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.totalPending").value(20.0));

        mvc.perform(logado(get("/api/clients").param("onlyPending", "true"), sessao))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].name").value("Deve Vinte"));

        mvc.perform(logado(get("/api/clients").param("search", "mais"), sessao))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].pendingAmount").value(0.0));
    }

    @Test
    void entradaComPendenteSomaNaDividaEAsEntradasSeguintesAbatem() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Fiado", "0");

        // Venda de 100: pagou 60 e ficou devendo 40.
        mvc.perform(logado(post("/api/receipts"), sessao).content("{\"clientId\":" + cliente
                        + ",\"amount\":60,\"pendingAmount\":40,\"date\":\"" + HOJE + "\",\"responsibleId\":1}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amount").value(60.0))
                .andExpect(jsonPath("$.pendingAdded").value(40.0));
        mvc.perform(logado(get("/api/clients/" + cliente), sessao))
                .andExpect(jsonPath("$.pendingAmount").value(40.0));

        // Só pendente: nenhum recebimento é gravado.
        mvc.perform(logado(post("/api/receipts"), sessao).content("{\"clientId\":" + cliente
                        + ",\"pendingAmount\":10,\"date\":\"" + HOJE + "\",\"responsibleId\":1}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.amount").value(0.0));
        mvc.perform(logado(get("/api/clients/" + cliente), sessao))
                .andExpect(jsonPath("$.pendingAmount").value(50.0));

        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "30", HOJE)))
                .andExpect(status().isCreated());
        mvc.perform(logado(get("/api/clients/" + cliente), sessao))
                .andExpect(jsonPath("$.totalToReceive").value(110.0))
                .andExpect(jsonPath("$.totalReceived").value(90.0))
                .andExpect(jsonPath("$.pendingAmount").value(20.0));
    }

    @Test
    void recebidoAbateSoADividaQueJaExistiaEOPendenteNovoEntraInteiro() throws Exception {
        long cliente = criarCliente(sessao, "Devia Cinquenta", "50");

        // Devia 50, pagou 30 e levou mais 20 fiado: fica devendo 20 + 20 = 40.
        mvc.perform(logado(post("/api/receipts"), sessao).content("{\"clientId\":" + cliente
                        + ",\"amount\":30,\"pendingAmount\":20,\"date\":\"" + HOJE + "\",\"responsibleId\":1}"))
                .andExpect(status().isCreated());
        mvc.perform(logado(get("/api/clients/" + cliente), sessao))
                .andExpect(jsonPath("$.pendingAmount").value(40.0));

        // Pagou 100 e ficou devendo 10 de novo: o que passou dos 40 não abate os 10 novos.
        mvc.perform(logado(post("/api/receipts"), sessao).content("{\"clientId\":" + cliente
                        + ",\"amount\":100,\"pendingAmount\":10,\"date\":\"" + HOJE + "\",\"responsibleId\":1}"))
                .andExpect(status().isCreated());
        mvc.perform(logado(get("/api/clients/" + cliente), sessao))
                .andExpect(jsonPath("$.pendingAmount").value(10.0));
    }

    @Test
    void pendenteNovoNaoEAbatidoPorQuemPagouAMaisAntes() throws Exception {
        long cliente = criarCliente(sessao, "Pagou Antes", "100");
        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "130", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(post("/api/receipts"), sessao).content("{\"clientId\":" + cliente
                        + ",\"pendingAmount\":40,\"date\":\"" + HOJE + "\",\"responsibleId\":1}"))
                .andExpect(status().isCreated());
        mvc.perform(logado(get("/api/clients/" + cliente), sessao))
                .andExpect(jsonPath("$.pendingAmount").value(40.0));
    }

    @Test
    void editarOTotalAReceberRecalculaOPendente() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Editado", "100");
        mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "30", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(put("/api/clients/" + cliente), sessao)
                        .content("{\"name\":\"Cliente Editado\",\"totalToReceive\":40,\"responsibleId\":1}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalToReceive").value(40.0))
                .andExpect(jsonPath("$.pendingAmount").value(10.0));
    }

    @Test
    void buscaIgnoraAcentosEMaiusculas() throws Exception {
        criarCliente(sessao, "João Conceição", "10");
        criarCliente(sessao, "Maria", "10");
        criarFornecedor(sessao, "Distribuidora São José");

        mvc.perform(logado(get("/api/clients").param("search", "JOAO conceicao"), sessao))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].name").value("João Conceição"));
        mvc.perform(logado(get("/api/suppliers").param("search", "sao jose"), sessao))
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void curingasDigitadosNaBuscaSaoTratadosComoTexto() throws Exception {
        criarCliente(sessao, "Cliente Comum", "10");
        criarCliente(sessao, "Desconto 10% Off", "10");

        mvc.perform(logado(get("/api/clients").param("search", "%"), sessao))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].name").value("Desconto 10% Off"));
        mvc.perform(logado(get("/api/clients").param("search", "_"), sessao))
                .andExpect(jsonPath("$.items", hasSize(0)));
    }

    @Test
    void fornecedorSomaOTotalPago() throws Exception {
        long fornecedor = criarFornecedor(sessao, "Fornecedor Soma");
        mvc.perform(logado(post("/api/outflows"), sessao).content(saida(fornecedor, "30.50", HOJE)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.description").value(org.hamcrest.Matchers.nullValue()));
        mvc.perform(logado(post("/api/outflows"), sessao).content(saida(fornecedor, "19.50", HOJE)))
                .andExpect(status().isCreated());

        mvc.perform(logado(get("/api/suppliers").param("search", "Soma"), sessao))
                .andExpect(jsonPath("$[0].totalPaid").value(50.0));
    }
}
