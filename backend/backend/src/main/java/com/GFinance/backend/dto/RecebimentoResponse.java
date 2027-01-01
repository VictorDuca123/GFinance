package com.GFinance.backend.dto;

import com.GFinance.backend.model.FormaDePagamento;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * id é nulo quando a entrada só lançou valor pendente (nada foi recebido).
 * pendingAdded é quanto foi somado à dívida do cliente nesta entrada.
 */
public record RecebimentoResponse(
        Long id,
        Long clientId,
        String clientName,
        BigDecimal amount,
        BigDecimal pendingAdded,
        LocalDate date,
        String additionalInfo,
        /** "PIX", "CASH" ou null (entradas antigas). */
        FormaDePagamento paymentMethod,
        /** Quem registrou e quando. */
        String responsibleName,
        OffsetDateTime dateTime
) {
}
