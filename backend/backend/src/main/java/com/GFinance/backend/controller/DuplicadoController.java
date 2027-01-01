package com.GFinance.backend.controller;

import com.GFinance.backend.dto.DuplicadoResponse;
import com.GFinance.backend.dto.ManterDuplicadoRequest;
import com.GFinance.backend.service.DuplicadoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/duplicates")
public class DuplicadoController {

    private final DuplicadoService service;

    public DuplicadoController(DuplicadoService service) {
        this.service = service;
    }

    @GetMapping
    public List<DuplicadoResponse> listar() {
        return service.listar();
    }

    @PostMapping("/keep")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void manter(@Valid @RequestBody ManterDuplicadoRequest pedido) {
        service.manter(pedido);
    }
}
