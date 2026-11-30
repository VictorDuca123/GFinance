package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record SaidaResponse(
        Long id,
        String descricao,
        BigDecimal valor,
        LocalDate dataSaida,
        Long fornecedorId,
        String fornecedorNome,
        LocalDateTime dataHoraRegistro,
        Long responsavelId,
        String responsavelNome
) {
}