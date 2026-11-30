package com.GFinance.backend.dto;

/** Formato de erro do contrato: {status, message}. Na etapa A4 ganha a lista "errors". */
public record ErroApiResponse(int status, String message) {
}