package com.GFinance.backend.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank(message = "Informe o usuário.") String username,
        @NotBlank(message = "Informe a senha.") String password) {

    // Esconde a senha se alguém imprimir este objeto num log por engano.
    @Override
    public String toString() {
        return "LoginRequest[username=" + username + ", password=***]";
    }
}