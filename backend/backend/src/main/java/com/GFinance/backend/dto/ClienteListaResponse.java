package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.util.List;

/** GET /api/clients → { items: [ClientDTO], totalPending } */
public record ClienteListaResponse(List<ClienteResponse> items, BigDecimal totalPending) {
}
