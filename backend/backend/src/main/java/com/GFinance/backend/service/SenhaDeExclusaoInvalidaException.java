package com.GFinance.backend.service;

public class SenhaDeExclusaoInvalidaException extends RuntimeException {

    public SenhaDeExclusaoInvalidaException(String mensagem) {
        super(mensagem);
    }
}
