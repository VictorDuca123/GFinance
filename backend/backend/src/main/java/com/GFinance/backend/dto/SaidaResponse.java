package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** { id, supplierId, supplierName, description, amount, date } */
public record SaidaResponse(
        Long id,
        Long supplierId,
        String supplierName,
        String description,
        BigDecimal amount,
        LocalDate date
) {
}
