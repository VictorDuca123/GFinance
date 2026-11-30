package com.GFinance.backend.controller;

import com.GFinance.backend.dto.RelatorioMensalResponse;
import com.GFinance.backend.dto.RelatorioResponse;
import com.GFinance.backend.service.RelatorioService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class RelatorioController {

    private final RelatorioService service;

    public RelatorioController(RelatorioService service) {
        this.service = service;
    }

    /** GET /api/reports/period?startDate=2026-11-01&endDate=2026-11-30 (os dois obrigatórios) */
    @GetMapping("/period")
    public RelatorioResponse porPeriodo(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return service.porPeriodo(startDate, endDate);
    }

    /** GET /api/reports/monthly?months=6 (padrão 6) */
    @GetMapping("/monthly")
    public List<RelatorioMensalResponse> mensal(@RequestParam(defaultValue = "6") int months) {
        return service.mensal(months);
    }
}
