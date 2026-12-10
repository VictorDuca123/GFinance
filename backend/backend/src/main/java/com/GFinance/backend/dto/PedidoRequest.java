package com.GFinance.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PedidoRequest(
        @NotBlank(message = "Escreva o que o cliente pediu.")
        @Size(max = 1000, message = "O pedido deve ter no máximo 1000 caracteres.")
        String description,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
}
