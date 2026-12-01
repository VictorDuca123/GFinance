package com.GFinance.backend.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SaudeController {

    private static final int SEGUNDOS_MAXIMOS_DA_CONSULTA = 3;

    private final JdbcTemplate jdbc;

    public SaudeController(JdbcTemplate jdbc) {
        this.jdbc = new JdbcTemplate(jdbc.getDataSource());
        this.jdbc.setQueryTimeout(SEGUNDOS_MAXIMOS_DA_CONSULTA);
    }

    @GetMapping("/health")
    public ResponseEntity<String> verificar() {
        HttpStatus status = bancoResponde() ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;
        return ResponseEntity.status(status)
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.TEXT_PLAIN)
                .body(status == HttpStatus.OK ? "ok" : "indisponivel");
    }

    private boolean bancoResponde() {
        try {
            Integer resposta = jdbc.queryForObject("SELECT 1", Integer.class);
            return resposta != null && resposta == 1;
        } catch (RuntimeException e) {
            return false;
        }
    }
}
