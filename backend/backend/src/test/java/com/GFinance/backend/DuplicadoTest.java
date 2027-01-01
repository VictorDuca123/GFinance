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

class DuplicadoTest extends TesteDeIntegracao {

    private static final LocalDate DIA = LocalDate.now(ZoneId.of("America/Sao_Paulo"));
    private static final String HOJE = DIA.toString();
    private static final String ONTEM = DIA.minusDays(1).toString();
    private static final String ANTEONTEM = DIA.minusDays(2).toString();

    private Sessao sessao;

    @BeforeEach
    void entrarNoSistema() throws Exception {
        sessao = entrar();
    }

    private long registrar(String rota, String corpo) throws Exception {
        return idDaResposta(mvc.perform(logado(post(rota), sessao).content(corpo)).andExpect(status().isCreated()).andReturn());
    }

    private static String confirmado(String corpo) {
        return corpo.replace("}", ",\"duplicateConfirmed\":true}");
    }

    private void esperarQuantidade(int quantos) throws Exception {
        mvc.perform(logado(get("/api/duplicates"), sessao)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(quantos));
    }

    @Test
    void avisaMesmoClienteEValorRegistradosEm24Horas() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Repete", "0");
        long primeira = registrar("/api/receipts", entrada(cliente, "50", ONTEM));
        long segunda = registrar("/api/receipts", entrada(cliente, "50", HOJE));

        mvc.perform(logado(get("/api/duplicates"), sessao)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].recordType").value("RECEBIMENTO"))
                .andExpect(jsonPath("$[0].personId").value(cliente))
                .andExpect(jsonPath("$[0].personName").value("Cliente Repete"))
                .andExpect(jsonPath("$[0].amount").value(50.0))
                .andExpect(jsonPath("$[0].original.id").value(primeira))
                .andExpect(jsonPath("$[0].original.date").value(ONTEM))
                .andExpect(jsonPath("$[0].repeated.id").value(segunda))
                .andExpect(jsonPath("$[0].repeated.dateTime").isNotEmpty())
                .andExpect(jsonPath("$[0].repeated.responsibleName").isNotEmpty());
    }

    /** Faz de conta que a entrada foi registrada há tantas horas. */
    private void registradaHa(long entrada, int horas) {
        jdbc.update("UPDATE recebimento SET data_hora_registro = data_hora_registro - make_interval(hours => ?) "
                + "WHERE id_recebimento = ?", horas, entrada);
    }

    @Test
    void contaAs24HorasPeloRegistroMesmoComDatasDistantes() throws Exception {
        long cliente = criarCliente(sessao, "Cliente 24h", "0");
        long primeira = registrar("/api/receipts", entrada(cliente, "50", DIA.minusDays(10).toString()));
        registrar("/api/receipts", entrada(cliente, "50", HOJE));
        registradaHa(primeira, 23);
        esperarQuantidade(1);
        registradaHa(primeira, 2);
        esperarQuantidade(0);
    }

    @Test
    void avisaMesmaDataMesmoRegistradaDiasDepois() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Mesma Data", "0");
        long primeira = registrar("/api/receipts", entrada(cliente, "50", ANTEONTEM));
        registrar("/api/receipts", entrada(cliente, "50", ANTEONTEM));
        registradaHa(primeira, 48);
        esperarQuantidade(1);
    }

    @Test
    void naoAvisaQuandoMudaClienteValorOuPassaDe24Horas() throws Exception {
        long a = criarCliente(sessao, "Cliente A", "0");
        long b = criarCliente(sessao, "Cliente B", "0");
        registradaHa(registrar("/api/receipts", entrada(a, "50", ONTEM)), 25);
        registrar("/api/receipts", entrada(a, "50", HOJE));
        registrar("/api/receipts", entrada(a, "50.01", HOJE));
        registrar("/api/receipts", entrada(b, "50", HOJE));
        esperarQuantidade(0);
    }

    @Test
    void manterTiraOAvisoSemMexerNoHistoricoEUmTerceiroAvisaDeNovo() throws Exception {
        long fornecedor = criarFornecedor(sessao, "Fornecedor Repete");
        registrar("/api/outflows", saida(fornecedor, "30", HOJE));
        long segunda = registrar("/api/outflows", saida(fornecedor, "30", HOJE));
        esperarQuantidade(1);
        int historico = contar("historico");

        String pedido = "{\"recordType\":\"SAIDA\",\"recordId\":" + segunda + "}";
        mvc.perform(logado(post("/api/duplicates/keep"), sessao).content(pedido)).andExpect(status().isNoContent());
        mvc.perform(logado(post("/api/duplicates/keep"), sessao).content(pedido)).andExpect(status().isNoContent());

        esperarQuantidade(0);
        assertThat(contar("saida")).isEqualTo(2);
        assertThat(contar("historico")).isEqualTo(historico);

        registrar("/api/outflows", saida(fornecedor, "30", HOJE));
        esperarQuantidade(1);
    }

    @Test
    void apagarORepetidoTiraOAviso() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Apaga", "0");
        registrar("/api/receipts", entrada(cliente, "50", HOJE));
        long segunda = registrar("/api/receipts", entrada(cliente, "50", HOJE));
        mvc.perform(logado(post("/api/receipts/" + segunda + "/delete"), sessao)
                .content("{\"responsibleId\":" + RESPONSAVEL_ATIVO + "}")).andExpect(status().isNoContent());
        esperarQuantidade(0);
    }

    @Test
    void quemJaConfirmouAoSalvarNaoEPerguntadoDeNovo() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Confirma", "0");
        long fornecedor = criarFornecedor(sessao, "Fornecedor Confirma");
        registrar("/api/receipts", entrada(cliente, "50", HOJE));
        registrar("/api/receipts", confirmado(entrada(cliente, "50", HOJE)));
        registrar("/api/outflows", saida(fornecedor, "50", HOJE));
        registrar("/api/outflows", confirmado(saida(fornecedor, "50", HOJE)));
        esperarQuantidade(0);
    }

    @Test
    void confirmarNaNovaTentativaComAMesmaChaveNaoGravaDeNovo() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Chave", "0");
        String corpo = entrada(cliente, "50", HOJE);
        mvc.perform(logado(post("/api/receipts"), sessao).header("Idempotency-Key", "dup-1").content(corpo))
                .andExpect(status().isCreated());
        mvc.perform(logado(post("/api/receipts"), sessao).header("Idempotency-Key", "dup-1").content(confirmado(corpo)))
                .andExpect(status().isCreated());
        assertThat(contar("recebimento")).isEqualTo(1);
    }

    @Test
    void manterValidaORegistroEExigeLogin() throws Exception {
        mvc.perform(logado(post("/api/duplicates/keep"), sessao).content("{\"recordType\":\"SAIDA\",\"recordId\":999999}"))
                .andExpect(status().isNotFound());
        mvc.perform(logado(post("/api/duplicates/keep"), sessao).content("{\"recordType\":\"CLIENTE\",\"recordId\":1}"))
                .andExpect(status().is(422));
        mvc.perform(get("/api/duplicates")).andExpect(status().isUnauthorized());
    }

    @Test
    void asListasTrazemAHoraEQuemRegistrou() throws Exception {
        long cliente = criarCliente(sessao, "Cliente Hora", "0");
        long fornecedor = criarFornecedor(sessao, "Fornecedor Hora");
        registrar("/api/receipts", entrada(cliente, "50", ONTEM));
        registrar("/api/outflows", saida(fornecedor, "20", HOJE));
        for (String rota : new String[]{"/api/receipts", "/api/outflows"}) {
            mvc.perform(logado(get(rota), sessao)).andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].dateTime").value(org.hamcrest.Matchers.startsWith(HOJE)))
                    .andExpect(jsonPath("$[0].responsibleName").isNotEmpty());
        }
    }
}
