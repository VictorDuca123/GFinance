package com.GFinance.backend.dto;

import com.GFinance.backend.model.FormaDePagamento;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

/** Dois registros parecidos: {@code repeated} é o que foi registrado depois, {@code original} o que já existia. */
public record DuplicadoResponse(
        /** "RECEBIMENTO" ou "SAIDA". */
        String recordType,
        Long personId,
        String personName,
        BigDecimal amount,
        Registro original,
        Registro repeated
) {
    public record Registro(
            Long id,
            LocalDate date,
            OffsetDateTime dateTime,
            String responsibleName,
            String description,
            /** Só nas entradas: "PIX", "CASH" ou null. */
            FormaDePagamento paymentMethod
    ) {
    }
}
