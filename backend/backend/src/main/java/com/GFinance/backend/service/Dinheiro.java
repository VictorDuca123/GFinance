package com.GFinance.backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class Dinheiro {

    private Dinheiro() {
    }

    public static BigDecimal duasCasas(BigDecimal valor) {
        return (valor == null ? BigDecimal.ZERO : valor).setScale(2, RoundingMode.HALF_UP);
    }
}
