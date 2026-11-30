package com.GFinance.backend.controller;

import com.GFinance.backend.dto.SaidaRequest;
import com.GFinance.backend.dto.SaidaResponse;
import com.GFinance.backend.service.SaidaService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/outflows")
public class SaidaController {

    private final SaidaService service;

    public SaidaController(SaidaService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SaidaResponse criar(@Valid @RequestBody SaidaRequest dados) {
        return service.criar(dados);
    }

    /** GET /api/outflows?startDate=2026-11-01&endDate=2026-11-30 (opcionais) */
    @GetMapping
    public List<SaidaResponse> listar(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return service.listar(startDate, endDate);
    }

    @GetMapping("/{id}")
    public SaidaResponse buscar(@PathVariable Long id) {
        return service.buscar(id);
    }
}
