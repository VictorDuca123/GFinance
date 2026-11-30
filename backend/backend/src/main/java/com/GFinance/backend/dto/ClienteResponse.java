package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ClienteResponse(
        Long id,
        String nome,
        String outrasInformacoes,
        BigDecimal totalAReceber,
        LocalDateTime dataHoraRegistro,
        Long responsavelId,
        String responsavelNome
) {
}