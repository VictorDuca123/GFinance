package com.GFinance.backend.service;

import java.time.LocalDate;

/** Regra comum dos filtros por período. */
public final class Periodo {

    private Periodo() {
    }

    /** Se as duas datas vierem, a inicial não pode ser depois da final (erro 422). */
    public static void validar(LocalDate inicio, LocalDate fim) {
        if (inicio != null && fim != null && inicio.isAfter(fim)) {
            throw new RegraDeNegocioException("A data inicial não pode ser depois da data final.");
        }
    }
}
