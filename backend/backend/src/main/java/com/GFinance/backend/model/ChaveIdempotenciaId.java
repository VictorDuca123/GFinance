package com.GFinance.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class ChaveIdempotenciaId implements Serializable {

    @Column(name = "idempotency_key", nullable = false, length = 64)
    private String chave;

    @Column(name = "route", nullable = false, length = 100)
    private String rota;

    protected ChaveIdempotenciaId() {
    }

    public ChaveIdempotenciaId(String chave, String rota) {
        this.chave = chave;
        this.rota = rota;
    }

    public String getChave() {
        return chave;
    }

    public String getRota() {
        return rota;
    }

    @Override
    public boolean equals(Object outro) {
        if (this == outro) {
            return true;
        }
        if (!(outro instanceof ChaveIdempotenciaId id)) {
            return false;
        }
        return Objects.equals(chave, id.chave) && Objects.equals(rota, id.rota);
    }

    @Override
    public int hashCode() {
        return Objects.hash(chave, rota);
    }
}
