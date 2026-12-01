package com.GFinance.backend.service;

import java.time.LocalDate;

public final class Periodo {

    private Periodo() {
    }

    public static void validar(LocalDate inicio, LocalDate fim) {
        if (inicio != null && fim != null && inicio.isAfter(fim)) {
            throw new RegraDeNegocioException("A data inicial não pode ser depois da data final.");
        }
    }
}
