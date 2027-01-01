package com.GFinance.backend.repository;

import com.GFinance.backend.dto.DuplicadoResponse;
import com.GFinance.backend.model.FormaDePagamento;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

/** Consultas de entradas e saídas parecidas: mesma pessoa, mesmo valor e menos de 24 horas entre os registros (ou a mesma data). */
@Repository
public class DuplicadoRepository {

    public static final String ENTRADA = "RECEBIMENTO";
    public static final String SAIDA = "SAIDA";

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    // %1$s tabela, %2$s id, %3$s data, %4$s descrição, %5$s forma, %6$s tabela da pessoa, %7$s id da pessoa.
    // DISTINCT ON: cada registro aparece uma vez, ao lado do parecido de data mais próxima.
    private static final String CONSULTA = """
            SELECT DISTINCT ON (n.%2$s)
                   p.%7$s AS pessoa_id, p.nome AS pessoa_nome, n.valor AS valor,
                   o.%2$s AS o_id, o.%3$s AS o_data, o.data_hora_registro AS o_hora, ro.nome AS o_quem,
                   o.%4$s AS o_descricao, %5$s AS o_forma,
                   n.%2$s AS n_id, n.%3$s AS n_data, n.data_hora_registro AS n_hora, rn.nome AS n_quem,
                   n.%4$s AS n_descricao, %8$s AS n_forma
            FROM %1$s n
                     JOIN %1$s o ON o.%7$s = n.%7$s AND o.valor = n.valor AND o.%2$s < n.%2$s
                AND (o.%3$s = n.%3$s OR n.data_hora_registro - o.data_hora_registro < INTERVAL '24 hours')
                     JOIN %6$s p ON p.%7$s = n.%7$s
                     JOIN responsavel rn ON rn.id_responsavel = n.id_responsavel
                     JOIN responsavel ro ON ro.id_responsavel = o.id_responsavel
            WHERE n.data_hora_registro >= ?
              AND NOT EXISTS (SELECT 1 FROM duplicado_mantido m WHERE m.tipo_registro = ? AND m.id_registro = n.%2$s)
            ORDER BY n.%2$s DESC, ABS(o.%3$s - n.%3$s), o.%2$s DESC
            """;

    private static final String ENTRADAS = CONSULTA.formatted("recebimento", "id_recebimento", "data_recebimento",
            "informacoes_adicionais", "o.forma_pagamento", "cliente", "id_cliente", "n.forma_pagamento");
    private static final String SAIDAS = CONSULTA.formatted("saida", "id_saida", "data_saida",
            "descricao", "NULL", "fornecedor", "id_fornecedor", "NULL");

    private final JdbcTemplate jdbc;

    public DuplicadoRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Registrados a partir de {@code desde}, do mais novo para o mais antigo. */
    public List<DuplicadoResponse> listar(String tipo, LocalDateTime desde) {
        return jdbc.query(ENTRADA.equals(tipo) ? ENTRADAS : SAIDAS, (rs, linha) -> new DuplicadoResponse(
                tipo, rs.getLong("pessoa_id"), rs.getString("pessoa_nome"), rs.getBigDecimal("valor"),
                registro(rs, "o_"), registro(rs, "n_")), desde, tipo);
    }

    public boolean existe(String tipo, Long id) {
        String sql = ENTRADA.equals(tipo)
                ? "SELECT EXISTS (SELECT 1 FROM recebimento WHERE id_recebimento = ?)"
                : "SELECT EXISTS (SELECT 1 FROM saida WHERE id_saida = ?)";
        return Boolean.TRUE.equals(jdbc.queryForObject(sql, Boolean.class, id));
    }

    /** Repetir não dá erro: duas pessoas podem tocar em "Manter" ao mesmo tempo. */
    public void manter(String tipo, Long id) {
        jdbc.update("INSERT INTO duplicado_mantido (tipo_registro, id_registro) VALUES (?, ?) ON CONFLICT DO NOTHING",
                tipo, id);
    }

    private static DuplicadoResponse.Registro registro(ResultSet rs, String prefixo) throws SQLException {
        String forma = rs.getString(prefixo + "forma");
        return new DuplicadoResponse.Registro(
                rs.getLong(prefixo + "id"),
                rs.getObject(prefixo + "data", LocalDate.class),
                rs.getObject(prefixo + "hora", LocalDateTime.class).atZone(FUSO).toOffsetDateTime(),
                rs.getString(prefixo + "quem"),
                rs.getString(prefixo + "descricao"),
                forma == null ? null : FormaDePagamento.valueOf(forma));
    }
}
