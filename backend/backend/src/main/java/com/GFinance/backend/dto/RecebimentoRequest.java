package com.GFinance.backend.dto;

import com.GFinance.backend.model.FormaDePagamento;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Uma entrada pode trazer o valor recebido, o valor que o cliente passou a dever, ou os dois.
 * Os dois começam em zero no app; pelo menos um precisa ser maior que zero.
 */
public record RecebimentoRequest(
        @NotNull(message = "O cliente é obrigatório.")
        Long clientId,

        @PositiveOrZero(message = "O valor não pode ser negativo.")
        @Digits(integer = 10, fraction = 2, message = "O valor deve ter no máximo 2 casas decimais.")
        BigDecimal amount,

        @PositiveOrZero(message = "O valor pendente não pode ser negativo.")
        @Digits(integer = 10, fraction = 2, message = "O valor pendente deve ter no máximo 2 casas decimais.")
        BigDecimal pendingAmount,

        @NotNull(message = "A data do recebimento é obrigatória.")
        LocalDate date,

        @Size(max = 255, message = "Informações adicionais deve ter no máximo 255 caracteres.")
        String additionalInfo,

        @NotNull(message = "O responsável é obrigatório.")
        Long responsibleId,

        /** Opcional: "PIX" ou "CASH". */
        FormaDePagamento paymentMethod,

        /**
         * Opcional: true quando a pessoa viu o aviso de repetido e quis salvar mesmo assim.
         * Fica fora do hash da Idempotency-Key: tentar de novo depois de uma queda de rede pode mudar só este campo.
         */
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
        Boolean duplicateConfirmed
) {
    public BigDecimal valorRecebido() {
        return amount == null ? BigDecimal.ZERO : amount;
    }

    public BigDecimal valorPendente() {
        return pendingAmount == null ? BigDecimal.ZERO : pendingAmount;
    }

    @AssertTrue(message = "Informe o valor recebido ou o valor pendente.")
    public boolean isAmountInformed() {
        // Valor negativo já tem a própria mensagem no campo; aqui só o caso "os dois em zero".
        if (valorRecebido().signum() < 0 || valorPendente().signum() < 0) {
            return true;
        }
        return valorRecebido().signum() > 0 || valorPendente().signum() > 0;
    }
}
