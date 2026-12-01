package com.GFinance.backend.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

/** POST e PUT /api/clients → { name, otherInfo, totalToReceive, responsibleId } */
public record ClienteRequest(
        @NotBlank(message = "O nome do cliente é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String name,

        @Size(max = 255, message = "Outras informações deve ter no máximo 255 caracteres.")
        String otherInfo,

        // Opcional. Se não vier: 0 na inclusão, e mantém o valor atual na edição.
        @PositiveOrZero(message = "O total a receber não pode ser negativo.")
        @Digits(integer = 10, fraction = 2, message = "O total a receber deve ter no máximo 2 casas decimais.")
        BigDecimal totalToReceive,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
}
