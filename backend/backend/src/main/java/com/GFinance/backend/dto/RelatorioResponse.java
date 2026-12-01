package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record RelatorioResponse(
        LocalDate startDate,
        LocalDate endDate,
        BigDecimal totalReceipts,
        BigDecimal totalOutflows,
        BigDecimal result
) {
}
