package com.GFinance.backend.repository;

import java.math.BigDecimal;

/** Resultado de uma soma agrupada: o id (do cliente ou fornecedor) e o total dele. */
public record TotalPorId(Long id, BigDecimal total) {
}
