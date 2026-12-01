package com.GFinance.backend.repository;

public final class PadraoDeBusca {

    private static final String BARRA = "\\";

    private PadraoDeBusca() {
    }

    public static String textoLiteral(String busca) {
        String texto = (busca == null) ? "" : busca.trim();
        return texto.replace(BARRA, BARRA + BARRA)
                .replace("%", BARRA + "%")
                .replace("_", BARRA + "_");
    }
}
