package com.GFinance.backend.dto;

import java.time.LocalDateTime;

public record HistoricoResponse(
        Long id,
        LocalDateTime dataHora,
        Long responsavelId,
        String responsavelNome,
        String acao,
        String tipoRegistro,
        Long idRegistro
) {
}