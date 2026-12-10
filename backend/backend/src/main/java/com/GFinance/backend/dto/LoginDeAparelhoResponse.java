package com.GFinance.backend.dto;

import java.time.OffsetDateTime;

/** Resposta do login do app: o token vai uma única vez e o app guarda no Keychain. */
public record LoginDeAparelhoResponse(String token, OffsetDateTime expiresAt, String username) {

    @Override
    public String toString() {
        return "LoginDeAparelhoResponse[token=***, expiresAt=" + expiresAt + ", username=" + username + "]";
    }
}
