package com.GFinance.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginDeAparelhoRequest(
        @NotBlank(message = "Informe o usuário.")
        @Size(max = 50, message = "O usuário deve ter no máximo 50 caracteres.") String username,
        @NotBlank(message = "Informe a senha.")
        @Size(max = 200, message = "A senha deve ter no máximo 200 caracteres.") String password,
        @Size(max = 80, message = "O nome do aparelho deve ter no máximo 80 caracteres.") String deviceName) {

    @Override
    public String toString() {
        return "LoginDeAparelhoRequest[username=" + username + ", password=***, deviceName=" + deviceName + "]";
    }
}
