package com.GFinance.backend.dto;

import java.math.BigDecimal;

public record FornecedorResponse(Long id, String name, String otherInfo, BigDecimal totalPaid) {
}
