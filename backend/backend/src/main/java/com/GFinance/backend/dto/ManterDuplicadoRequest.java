package com.GFinance.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record ManterDuplicadoRequest(
        @NotNull(message = "O tipo do registro é obrigatório.")
        @Pattern(regexp = "RECEBIMENTO|SAIDA", message = "Tipo de registro inválido.")
        String recordType,

        @NotNull(message = "O registro é obrigatório.")
        Long recordId
) {
}
