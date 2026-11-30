package com.GFinance.backend.dto;

import java.math.BigDecimal;

/** Um mês de GET /api/reports/monthly → { month: "2026-06", totalReceipts, totalOutflows, result } */
public record RelatorioMensalResponse(
        String month,
        BigDecimal totalReceipts,
        BigDecimal totalOutflows,
        BigDecimal result
) {
}
