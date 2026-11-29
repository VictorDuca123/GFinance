package com.GFinance.backend.controller;

import com.GFinance.backend.dto.ResponsavelResponse;
import com.GFinance.backend.service.ResponsavelService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/responsibles")
public class ResponsavelController {

    private final ResponsavelService service;

    public ResponsavelController(ResponsavelService service) {
        this.service = service;
    }

    @GetMapping
    public List<ResponsavelResponse> listar() {
        return service.listarAtivos();
    }
}