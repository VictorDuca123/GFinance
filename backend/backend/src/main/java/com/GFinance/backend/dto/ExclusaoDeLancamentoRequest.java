package com.GFinance.backend.dto;

import jakarta.validation.constraints.NotNull;

/** Pedido para apagar uma única entrada ou saída. Sem senha: o app pergunta se a pessoa tem certeza. */
public record ExclusaoDeLancamentoRequest(
        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
}
