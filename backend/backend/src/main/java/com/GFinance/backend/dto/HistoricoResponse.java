package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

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
