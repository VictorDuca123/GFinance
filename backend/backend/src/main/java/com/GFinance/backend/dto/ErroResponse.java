package com.GFinance.backend.dto;

import java.time.LocalDateTime;

public record ErroResponse(int status, String erro, LocalDateTime dataHora) {
}