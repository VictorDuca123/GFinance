package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SaidaResponse(
        Long id,
        Long supplierId,
        String supplierName,
        String description,
        BigDecimal amount,
        LocalDate date
) {
}
