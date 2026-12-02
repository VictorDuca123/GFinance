package com.GFinance.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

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
        String additionalInfo
) {
}
