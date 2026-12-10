package com.GFinance.backend.controller;

import com.GFinance.backend.dto.PedidoRequest;
import com.GFinance.backend.dto.PedidoResponse;
import com.GFinance.backend.service.PedidoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/clients/{clienteId}/orders")
public class PedidoController {

    private final PedidoService service;

    public PedidoController(PedidoService service) {
        this.service = service;
    }

    @GetMapping
    public List<PedidoResponse> listar(@PathVariable Long clienteId) {
        return service.listar(clienteId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PedidoResponse criar(@PathVariable Long clienteId, @Valid @RequestBody PedidoRequest dados) {
        return service.criar(clienteId, dados);
    }
}
