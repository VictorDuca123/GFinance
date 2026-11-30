package com.GFinance.backend.controller;

import com.GFinance.backend.dto.ClienteRequest;
import com.GFinance.backend.dto.ClienteResponse;
import com.GFinance.backend.service.ClienteService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/clients")
public class ClienteController {

    private final ClienteService service;

    public ClienteController(ClienteService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ClienteResponse criar(@RequestHeader(value = "Idempotency-Key", required = false) String chave,
                                 @Valid @RequestBody ClienteRequest dados) {
        return service.criar(dados, chave);
    }

    @GetMapping
    public List<ClienteResponse> listar() {
        return service.listar();
    }

    @GetMapping("/{id}")
    public ClienteResponse buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @PutMapping("/{id}")
    public ClienteResponse editar(@PathVariable Long id, @Valid @RequestBody ClienteRequest dados) {
        return service.editar(id, dados);
    }
}