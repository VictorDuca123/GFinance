package com.GFinance.backend.dto;

import java.util.List;

public record HistoricoPaginaResponse(List<HistoricoResponse> items, int page, int size, long totalItems) {
}
