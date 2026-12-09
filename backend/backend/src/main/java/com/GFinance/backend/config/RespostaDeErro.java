package com.GFinance.backend.config;

import com.GFinance.backend.dto.ErroApiResponse;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;

/** Escreve um erro no formato da API ({status, message, errors}) direto na resposta, fora dos controllers. */
final class RespostaDeErro {

    private RespostaDeErro() {
    }

    static void escrever(HttpServletResponse response, JsonMapper jsonMapper,
                         HttpStatus status, String mensagem) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        jsonMapper.writeValue(response.getOutputStream(), new ErroApiResponse(status.value(), mensagem));
    }
}
