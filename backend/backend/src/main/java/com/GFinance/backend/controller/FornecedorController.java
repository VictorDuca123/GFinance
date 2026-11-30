package com.GFinance.backend.controller;

import com.GFinance.backend.dto.FornecedorRequest;
import com.GFinance.backend.dto.FornecedorResponse;
import com.GFinance.backend.service.FornecedorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/suppliers")
public class FornecedorController {

    private final FornecedorService service;

    public FornecedorController(FornecedorService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FornecedorResponse criar(@Valid @RequestBody FornecedorRequest dados) {
        return service.criar(dados);
    }

    /** GET /api/suppliers?search=maria (opcional) */
    @GetMapping
    public List<FornecedorResponse> listar(@RequestParam(required = false) String search) {
        return service.listar(search);
    }

    @GetMapping("/{id}")
    public FornecedorResponse buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @PutMapping("/{id}")
    public FornecedorResponse editar(@PathVariable Long id, @Valid @RequestBody FornecedorRequest dados) {
        return service.editar(id, dados);
    }
}
