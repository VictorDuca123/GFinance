package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** GET /api/reports/period → { startDate, endDate, totalReceipts, totalOutflows, result } */
public record RelatorioResponse(
        LocalDate startDate,
        LocalDate endDate,
        BigDecimal totalReceipts,
        BigDecimal totalOutflows,
        BigDecimal result
) {
}
