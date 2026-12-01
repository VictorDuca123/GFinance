package com.GFinance.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;

import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RelatorioTest extends TesteDeIntegracao {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final LocalDate HOJE = LocalDate.now(FUSO);

    private Sessao sessao;

    @BeforeEach
    void prepararMovimentos() throws Exception {
        sessao = entrar();
        long cliente = criarCliente(sessao, "Cliente Relatorio", "500");
        long fornecedor = criarFornecedor(sessao, "Fornecedor Relatorio");
        String mesPassado = HOJE.minusMonths(1).withDayOfMonth(10).toString();

        for (String corpo : new String[]{
                entrada(cliente, "100", HOJE.toString()),
                entrada(cliente, "30.50", HOJE.toString()),
                entrada(cliente, "200", mesPassado)}) {
            mvc.perform(logado(post("/api/receipts"), sessao).content(corpo)).andExpect(status().isCreated());
        }
        for (String corpo : new String[]{
                saida(fornecedor, "40", HOJE.toString()),
                saida(fornecedor, "15", mesPassado)}) {
            mvc.perform(logado(post("/api/outflows"), sessao).content(corpo)).andExpect(status().isCreated());
        }
    }

    @Test
    void relatorioDoPeriodoSomaSoOQueEstaDentroDasDatas() throws Exception {
        mvc.perform(logado(get("/api/reports/period"), sessao)
                        .param("startDate", HOJE.toString())
                        .param("endDate", HOJE.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.startDate").value(HOJE.toString()))
                .andExpect(jsonPath("$.endDate").value(HOJE.toString()))
                .andExpect(jsonPath("$.totalReceipts").value(130.5))
                .andExpect(jsonPath("$.totalOutflows").value(40.0))
                .andExpect(jsonPath("$.result").value(90.5));
    }

    @Test
    void relatorioDoPeriodoValidaAsDatas() throws Exception {
        mvc.perform(logado(get("/api/reports/period"), sessao).param("startDate", HOJE.toString()))
                .andExpect(status().isBadRequest());
        mvc.perform(logado(get("/api/reports/period"), sessao)
                        .param("startDate", HOJE.toString())
                        .param("endDate", HOJE.minusDays(1).toString()))
                .andExpect(status().is(422));
    }

    @Test
    void relatorioMensalTrazOsUltimosMesesTerminandoNoAtual() throws Exception {
        mvc.perform(logado(get("/api/reports/monthly").param("months", "3"), sessao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[2].month").value(YearMonth.now(FUSO).toString()))
                .andExpect(jsonPath("$[2].totalReceipts").value(130.5))
                .andExpect(jsonPath("$[2].result").value(90.5))
                .andExpect(jsonPath("$[1].month").value(YearMonth.now(FUSO).minusMonths(1).toString()))
                .andExpect(jsonPath("$[1].totalReceipts").value(200.0))
                .andExpect(jsonPath("$[1].totalOutflows").value(15.0));
        mvc.perform(logado(get("/api/reports/monthly").param("months", "0"), sessao))
                .andExpect(status().is(422));
    }

    @Test
    void historicoEhPaginadoEUsaHorarioDeBrasilia() throws Exception {
        mvc.perform(logado(get("/api/activities").param("page", "0").param("size", "3"), sessao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(3))
                .andExpect(jsonPath("$.totalItems").value(7))
                .andExpect(jsonPath("$.items", hasSize(3)))
                .andExpect(jsonPath("$.items[*].dateTime").value(everyItem(endsWith("-03:00"))))
                .andExpect(jsonPath("$.items[0].recordName").value("Fornecedor Relatorio"))
                .andExpect(jsonPath("$.items[0].amount").value(15.0));
        mvc.perform(logado(get("/api/activities").param("page", "2").param("size", "3"), sessao))
                .andExpect(jsonPath("$.items", hasSize(1)));
        mvc.perform(logado(get("/api/activities").param("page", "-1"), sessao))
                .andExpect(status().is(422));
    }
}
