package com.GFinance.backend.dto;

import java.util.List;

/**
 * Formato de erro do contrato: {status, message, errors: [{field, message}]}.
 * "errors" lista os campos com problema. Quando o erro não é de um campo, vem vazia: [].
 */
public record ErroApiResponse(int status, String message, List<CampoComErro> errors) {

    /** Um campo com problema: o nome do campo no JSON e o que está errado nele. */
    public record CampoComErro(String field, String message) {
    }

    /** Atalho para erro sem campo (lista vazia). */
    public ErroApiResponse(int status, String message) {
        this(status, message, List.of());
    }
}