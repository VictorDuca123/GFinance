package com.GFinance.backend.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/** POST /api/receipts → { clientId, amount, date, additionalInfo, responsibleId } */
public record RecebimentoRequest(
        @NotNull(message = "O cliente é obrigatório.")
        Long clientId,

        @NotNull(message = "O valor é obrigatório.")
        @Positive(message = "O valor deve ser maior que zero.")
        @Digits(integer = 10, fraction = 2, message = "O valor deve ter no máximo 2 casas decimais.")
        BigDecimal amount,

        @NotNull(message = "A data do recebimento é obrigatória.")
        LocalDate date,

        @Size(max = 255, message = "Informações adicionais deve ter no máximo 255 caracteres.")
        String additionalInfo,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
}
