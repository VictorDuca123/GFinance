package com.GFinance.backend.service;

public class LoginInvalidoException extends RuntimeException {

    public LoginInvalidoException() {
        super("Usuário ou senha incorretos.");
    }
}