package com.GFinance.backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SaidaRequest(
        @NotNull(message = "O fornecedor é obrigatório.")
        Long supplierId,

        @Size(max = 255, message = "A descrição deve ter no máximo 255 caracteres.")
        String description,

        @NotNull(message = "O valor é obrigatório.")
        @Positive(message = "O valor deve ser maior que zero.")
        @Digits(integer = 10, fraction = 2, message = "O valor deve ter no máximo 2 casas decimais.")
        BigDecimal amount,

        @NotNull(message = "A data da saída é obrigatória.")
        LocalDate date,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId,

        /**
         * Opcional: true quando a pessoa viu o aviso de repetido e quis salvar mesmo assim.
         * Fica fora do hash da Idempotency-Key: tentar de novo depois de uma queda de rede pode mudar só este campo.
         */
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
        Boolean duplicateConfirmed
) {
}
