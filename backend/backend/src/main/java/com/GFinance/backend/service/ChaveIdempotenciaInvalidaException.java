package com.GFinance.backend.service;

public class ChaveIdempotenciaInvalidaException extends RuntimeException {

    public ChaveIdempotenciaInvalidaException(String mensagem) {
        super(mensagem);
    }
}
