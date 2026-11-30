package com.GFinance.backend.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SaidaRequest(
        @NotBlank(message = "A descrição é obrigatória.")
        @Size(max = 255, message = "A descrição deve ter no máximo 255 caracteres.")
        String descricao,

        @NotNull(message = "O valor é obrigatório.")
        @Positive(message = "O valor deve ser maior que zero.")
        @Digits(integer = 10, fraction = 2, message = "O valor deve ter no máximo 2 casas decimais.")
        BigDecimal valor,

        @NotNull(message = "A data da saída é obrigatória.")
        LocalDate dataSaida,

        @NotNull(message = "O fornecedor é obrigatório.")
        Long fornecedorId,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
}