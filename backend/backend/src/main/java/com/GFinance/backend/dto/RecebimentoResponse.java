package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** { id, clientId, clientName, amount, date, additionalInfo } */
public record RecebimentoResponse(
        Long id,
        Long clientId,
        String clientName,
        BigDecimal amount,
        LocalDate date,
        String additionalInfo
) {
}
