package com.GFinance.backend.dto;

import java.math.BigDecimal;

public record ClienteResponse(
        Long id,
        String name,
        String otherInfo,
        BigDecimal totalToReceive,
        BigDecimal totalReceived,
        BigDecimal pendingAmount
) {
}
