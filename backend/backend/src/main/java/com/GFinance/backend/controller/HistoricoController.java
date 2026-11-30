package com.GFinance.backend.controller;

import com.GFinance.backend.dto.HistoricoResponse;
import com.GFinance.backend.service.HistoricoService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/history")
public class HistoricoController {

    private final HistoricoService service;

    public HistoricoController(HistoricoService service) {
        this.service = service;
    }

    @GetMapping
    public List<HistoricoResponse> listar() {
        return service.listar();
    }
}