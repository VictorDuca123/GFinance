package com.GFinance.backend.controller;

import com.GFinance.backend.dto.RecebimentoRequest;
import com.GFinance.backend.dto.RecebimentoResponse;
import com.GFinance.backend.service.RecebimentoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/receipts")
public class RecebimentoController {

    private final RecebimentoService service;

    public RecebimentoController(RecebimentoService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RecebimentoResponse criar(@RequestHeader(value = "Idempotency-Key", required = false) String chave,
                                     @Valid @RequestBody RecebimentoRequest dados) {
        return service.criar(dados, chave);
    }

    @GetMapping
    public List<RecebimentoResponse> listar(@RequestParam(required = false) Long clienteId) {
        return service.listar(clienteId);
    }

    @GetMapping("/{id}")
    public RecebimentoResponse buscar(@PathVariable Long id) {
        return service.buscar(id);
    }
}