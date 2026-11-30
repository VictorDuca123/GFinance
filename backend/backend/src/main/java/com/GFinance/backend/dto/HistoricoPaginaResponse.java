package com.GFinance.backend.dto;

import java.util.List;

/** GET /api/activities → { items, page, size, totalItems } */
public record HistoricoPaginaResponse(List<HistoricoResponse> items, int page, int size, long totalItems) {
}
