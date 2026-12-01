package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.util.List;

public record ClienteListaResponse(List<ClienteResponse> items, BigDecimal totalPending) {
}
