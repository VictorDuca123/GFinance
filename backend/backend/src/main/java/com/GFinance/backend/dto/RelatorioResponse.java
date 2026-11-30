package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record RelatorioResponse(
        LocalDate inicio,
        LocalDate fim,
        BigDecimal totalRecebimentos,
        BigDecimal totalSaidas,
        BigDecimal resultado
) {
}