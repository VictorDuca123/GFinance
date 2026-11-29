package com.GFinance.backend.service;

public class ResponsavelInvalidoException extends RuntimeException {

    public ResponsavelInvalidoException(String mensagem) {
        super(mensagem);
    }
}