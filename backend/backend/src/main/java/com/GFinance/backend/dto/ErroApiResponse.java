package com.GFinance.backend.dto;

import java.util.List;

public record ErroApiResponse(int status, String message, List<CampoComErro> errors) {

    public record CampoComErro(String field, String message) {
    }

    public ErroApiResponse(int status, String message) {
        this(status, message, List.of());
    }
}