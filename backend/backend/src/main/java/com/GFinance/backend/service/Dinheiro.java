package com.GFinance.backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Garante que todo valor em dinheiro saia no JSON com 2 casas (ex.: 0 vira 0.00). */
public final class Dinheiro {

    private Dinheiro() {
    }

    public static BigDecimal duasCasas(BigDecimal valor) {
        return (valor == null ? BigDecimal.ZERO : valor).setScale(2, RoundingMode.HALF_UP);
    }
}
