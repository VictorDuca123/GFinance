package com.GFinance.backend.dto;

import java.time.LocalDateTime;

public record FornecedorResponse(
        Long id,
        String nome,
        String outrasInformacoes,
        LocalDateTime dataHoraRegistro,
        Long responsavelId,
        String responsavelNome
) {
}