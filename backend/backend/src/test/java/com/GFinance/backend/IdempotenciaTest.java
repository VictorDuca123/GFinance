package com.GFinance.backend;

import com.GFinance.backend.dto.RecebimentoRequest;
import com.GFinance.backend.service.IdempotenciaService;
import com.GFinance.backend.service.LimpezaIdempotenciaTarefa;
import com.GFinance.backend.service.RecebimentoService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class IdempotenciaTest extends TesteDeIntegracao {

    private static final String HOJE = LocalDate.now(ZoneId.of("America/Sao_Paulo")).toString();
    private static final String CABECALHO = "Idempotency-Key";

    @Autowired
    private IdempotenciaService idempotencia;

    @Autowired
    private RecebimentoService recebimentoService;

    @Autowired
    private LimpezaIdempotenciaTarefa limpeza;

    private Sessao sessao;
    private long cliente;

    @BeforeEach
    void prepararCliente() throws Exception {
        sessao = entrar();
        cliente = criarCliente(sessao, "Cliente Idempotente", "100");
    }

    private String enviarEntrada(String chave, String valor, int statusEsperado) throws Exception {
        return corpo(mvc.perform(logado(post("/api/receipts"), sessao)
                        .header(CABECALHO, chave)
                        .content(entrada(cliente, valor, HOJE)))
                .andExpect(status().is(statusEsperado))
                .andReturn());
    }

    @Test
    void mesmaChaveEMesmoCorpoDevolvemAMesmaRespostaSemGravarDeNovo() throws Exception {
        String primeira = enviarEntrada("chave-repetida-1", "50", 201);
        int historicoDepoisDaPrimeira = contar("historico");

        String segunda = enviarEntrada("chave-repetida-1", "50", 201);
        String terceira = corpo(mvc.perform(logado(post("/api/receipts"), sessao)
                        .header(CABECALHO, "chave-repetida-1")
                        .content("{ \"responsibleId\":1, \"date\":\"" + HOJE + "\", \"amount\":50, \"clientId\":"
                                + cliente + " }"))
                .andExpect(status().isCreated())
                .andReturn());

        assertThat(segunda).isEqualTo(primeira);
        assertThat(terceira).isEqualTo(primeira);
        assertThat(contar("recebimento")).isEqualTo(1);
        assertThat(contar("historico")).isEqualTo(historicoDepoisDaPrimeira);
    }

    @Test
    void mesmaChaveComCorpoDiferenteResponde422SemGravar() throws Exception {
        enviarEntrada("chave-corpo-diferente", "50", 201);

        mvc.perform(logado(post("/api/receipts"), sessao)
                        .header(CABECALHO, "chave-corpo-diferente")
                        .content(entrada(cliente, "60", HOJE)))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[0].field").value(CABECALHO));
        assertThat(contar("recebimento")).isEqualTo(1);
    }

    @Test
    void aMesmaChaveEmRotasDiferentesEhIndependente() throws Exception {
        long fornecedor = criarFornecedor(sessao, "Fornecedor Idempotente");
        enviarEntrada("chave-nas-duas-rotas", "50", 201);

        mvc.perform(logado(post("/api/outflows"), sessao)
                        .header(CABECALHO, "chave-nas-duas-rotas")
                        .content(saida(fornecedor, "25", HOJE)))
                .andExpect(status().isCreated());

        assertThat(contar("recebimento")).isEqualTo(1);
        assertThat(contar("saida")).isEqualTo(1);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "com espaço", "aspas';--", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"})
    void chaveInvalidaResponde422(String chave) throws Exception {
        mvc.perform(logado(post("/api/receipts"), sessao)
                        .header(CABECALHO, chave)
                        .content(entrada(cliente, "5", HOJE)))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[0].field").value(CABECALHO));
        assertThat(contar("recebimento")).isZero();
    }

    @Test
    void pedidoComErroNaoGuardaAChave() throws Exception {
        mvc.perform(logado(post("/api/receipts"), sessao)
                        .header(CABECALHO, "chave-com-erro")
                        .content(entrada(999_999L, "10", HOJE)))
                .andExpect(status().isNotFound());

        assertThat(contar("idempotency_keys")).isZero();
        enviarEntrada("chave-com-erro", "10", 201);
    }

    @Test
    void semOCabecalhoCadaPedidoGrava() throws Exception {
        for (int vez = 0; vez < 2; vez++) {
            mvc.perform(logado(post("/api/receipts"), sessao).content(entrada(cliente, "10", HOJE)))
                    .andExpect(status().isCreated());
        }
        assertThat(contar("recebimento")).isEqualTo(2);
    }

    @Test
    void dezPedidosSimultaneosComAMesmaChaveGravamUmaVezSo() throws Exception {
        RecebimentoRequest pedido = new RecebimentoRequest(cliente, new BigDecimal("3.33"), null,
                LocalDate.parse(HOJE), null, RESPONSAVEL_ATIVO, null, null);
        int pedidos = 10;
        CountDownLatch largada = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(pedidos);
        List<Future<ResponseEntity<?>>> respostas = new ArrayList<>();
        try {
            for (int i = 0; i < pedidos; i++) {
                respostas.add(executor.submit(() -> {
                    largada.await();
                    return idempotencia.criarUmaVez("chave-simultanea", "POST /api/receipts", pedido,
                            () -> recebimentoService.criar(pedido));
                }));
            }
            largada.countDown();

            Object primeiroCorpo = null;
            for (Future<ResponseEntity<?>> resposta : respostas) {
                ResponseEntity<?> recebida = resposta.get(60, TimeUnit.SECONDS);
                assertThat(recebida.getStatusCode().value()).isEqualTo(201);
                if (primeiroCorpo == null) {
                    primeiroCorpo = recebida.getBody();
                }
                assertThat(recebida.getBody()).isEqualTo(primeiroCorpo);
            }
        } finally {
            executor.shutdownNow();
        }
        assertThat(contar("recebimento")).isEqualTo(1);
    }

    @Test
    void chaveComMaisDe24HorasEhTratadaComoNova() throws Exception {
        enviarEntrada("chave-antiga", "50", 201);
        jdbc.update("UPDATE idempotency_keys SET created_at = LOCALTIMESTAMP - INTERVAL '25 hours' WHERE idempotency_key = ?",
                "chave-antiga");

        enviarEntrada("chave-antiga", "60", 201);

        assertThat(contar("recebimento")).isEqualTo(2);
    }

    @Test
    void limpezaAgendadaApagaSomenteChavesComMaisDe24Horas() throws Exception {
        enviarEntrada("chave-recente", "10", 201);
        enviarEntrada("chave-expirada", "20", 201);
        jdbc.update("UPDATE idempotency_keys SET created_at = LOCALTIMESTAMP - INTERVAL '25 hours' WHERE idempotency_key = ?",
                "chave-expirada");

        limpeza.apagarChavesExpiradas();

        assertThat(jdbc.queryForList("SELECT idempotency_key FROM idempotency_keys", String.class))
                .containsExactly("chave-recente");
    }
}
