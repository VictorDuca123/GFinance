package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record RecebimentoResponse(
        Long id,
        Long clienteId,
        String clienteNome,
        BigDecimal valor,
        LocalDate dataRecebimento,
        String informacoesAdicionais,
        LocalDateTime dataHoraRegistro,
        Long responsavelId,
        String responsavelNome
) {
}