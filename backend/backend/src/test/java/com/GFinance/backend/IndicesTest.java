package com.GFinance.backend;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** A migração V5 criou os índices (e a V1 continua com os dela). */
class IndicesTest extends TesteDeIntegracao {

    @Test
    void indicesDasChavesEstrangeirasEDasListasExistem() {
        List<String> indices = jdbc.queryForList(
                "SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()", String.class);

        assertThat(indices).contains(
                "idx_cliente_responsavel", "idx_fornecedor_responsavel", "idx_recebimento_responsavel",
                "idx_saida_responsavel", "idx_historico_responsavel",
                "idx_historico_data_hora_id", "idx_recebimento_data_id", "idx_saida_data_id",
                "idx_cliente_nome", "idx_recebimento_cli_data");
    }
}
