package com.GFinance.backend.dto;

import java.math.BigDecimal;

public record RelatorioMensalResponse(
        String month,
        BigDecimal totalReceipts,
        BigDecimal totalOutflows,
        BigDecimal result
) {
}
