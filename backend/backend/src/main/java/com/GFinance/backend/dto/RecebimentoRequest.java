package com.GFinance.backend.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record RecebimentoRequest(
        @NotNull(message = "O cliente é obrigatório.")
        Long clienteId,

        @NotNull(message = "O valor é obrigatório.")
        @Positive(message = "O valor deve ser maior que zero.")
        @Digits(integer = 10, fraction = 2, message = "O valor deve ter no máximo 2 casas decimais.")
        BigDecimal valor,

        @NotNull(message = "A data do recebimento é obrigatória.")
        LocalDate dataRecebimento,

        @Size(max = 255, message = "Informações adicionais deve ter no máximo 255 caracteres.")
        String informacoesAdicionais,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
}