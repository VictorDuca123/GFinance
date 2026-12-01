package com.GFinance.backend.dto;

import java.math.BigDecimal;

/** SupplierDTO = { id, name, otherInfo, totalPaid } */
public record FornecedorResponse(Long id, String name, String otherInfo, BigDecimal totalPaid) {
}
