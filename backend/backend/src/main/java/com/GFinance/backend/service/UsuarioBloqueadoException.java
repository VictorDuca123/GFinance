package com.GFinance.backend.service;

public class UsuarioBloqueadoException extends RuntimeException {

    public UsuarioBloqueadoException() {
        super("Muitas tentativas. Tente de novo em alguns minutos.");
    }
}