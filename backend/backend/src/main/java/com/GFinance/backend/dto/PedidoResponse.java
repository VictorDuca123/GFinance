package com.GFinance.backend.dto;

import java.time.OffsetDateTime;

public record PedidoResponse(
        Long id,
        Long clientId,
        String description,
        String responsibleName,
        OffsetDateTime dateTime
) {
}
