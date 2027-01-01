package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record SaidaResponse(
        Long id,
        Long supplierId,
        String supplierName,
        String description,
        BigDecimal amount,
        LocalDate date,
        /** Quem registrou e quando. */
        String responsibleName,
        OffsetDateTime dateTime
) {
}
