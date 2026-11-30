package com.GFinance.backend.controller;

import com.GFinance.backend.dto.SaidaRequest;
import com.GFinance.backend.dto.SaidaResponse;
import com.GFinance.backend.service.SaidaService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/expenses")
public class SaidaController {

    private final SaidaService service;

    public SaidaController(SaidaService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SaidaResponse criar(@RequestHeader(value = "Idempotency-Key", required = false) String chave,
                               @Valid @RequestBody SaidaRequest dados) {
        return service.criar(dados, chave);
    }

    @GetMapping
    public List<SaidaResponse> listar() {
        return service.listar();
    }

    @GetMapping("/{id}")
    public SaidaResponse buscar(@PathVariable Long id) {
        return service.buscar(id);
    }
}