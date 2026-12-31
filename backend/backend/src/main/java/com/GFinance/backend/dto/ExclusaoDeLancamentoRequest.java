package com.GFinance.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Pedido para apagar uma única entrada ou saída, com a mesma senha de exclusão dos cadastros. */
public record ExclusaoDeLancamentoRequest(
        @NotBlank(message = "Informe a senha de exclusão.")
        @Size(max = 200, message = "Senha de exclusão incorreta.")
        String password,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
    /** A senha nunca aparece em logs. */
    @Override
    public String toString() {
        return "ExclusaoDeLancamentoRequest[responsibleId=" + responsibleId + "]";
    }
}
