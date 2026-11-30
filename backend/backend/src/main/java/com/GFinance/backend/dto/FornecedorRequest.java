package com.GFinance.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record FornecedorRequest(
        @NotBlank(message = "O nome do fornecedor é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String nome,

        @Size(max = 255, message = "Outras informações deve ter no máximo 255 caracteres.")
        String outrasInformacoes,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId
) {
}