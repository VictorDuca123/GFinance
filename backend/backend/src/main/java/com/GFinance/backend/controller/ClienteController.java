package com.GFinance.backend.controller;

import com.GFinance.backend.dto.ClienteListaResponse;
import com.GFinance.backend.dto.ClienteRequest;
import com.GFinance.backend.dto.ClienteResponse;
import com.GFinance.backend.service.ClienteService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/clients")
public class ClienteController {

    private final ClienteService service;

    public ClienteController(ClienteService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ClienteResponse criar(@Valid @RequestBody ClienteRequest dados) {
        return service.criar(dados);
    }

    /** GET /api/clients?search=ana&onlyPending=true (os dois são opcionais) */
    @GetMapping
    public ClienteListaResponse listar(@RequestParam(required = false) String search,
                                       @RequestParam(defaultValue = "false") boolean onlyPending) {
        return service.listar(search, onlyPending);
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
