package com.GFinance.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Pedido de exclusão de um cliente ou fornecedor.
 * Sem marcar nada, só o cadastro sai: as entradas/saídas continuam nos relatórios, sem dono.
 *
 * @param deleteRecords apaga também as linhas dele (e das entradas/saídas dele) no histórico
 * @param deleteReports apaga também as entradas/saídas dele, que saem dos totais dos relatórios
 */
public record ExclusaoRequest(
        @NotBlank(message = "Informe a senha de exclusão.")
        @Size(max = 200, message = "Senha de exclusão incorreta.")
        String password,

        boolean deleteRecords,

        boolean deleteReports,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
    /** A senha nunca aparece em logs. */
    @Override
    public String toString() {
        return "ExclusaoRequest[deleteRecords=" + deleteRecords + ", deleteReports=" + deleteReports
                + ", responsibleId=" + responsibleId + "]";
    }
}
