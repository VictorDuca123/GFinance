package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * Um item de GET /api/activities:
 * { id, responsibleName, action, recordType, recordId, recordName, amount, dateTime }.
 * amount só vem em RECEBIMENTO e SAIDA (nos outros é null).
 */
public record HistoricoResponse(
        Long id,
        String responsibleName,
        String action,
        String recordType,
        Long recordId,
        String recordName,
        BigDecimal amount,
        OffsetDateTime dateTime
) {
}
