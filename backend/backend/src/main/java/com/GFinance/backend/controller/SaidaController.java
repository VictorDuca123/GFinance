package com.GFinance.backend.controller;

import com.GFinance.backend.dto.SaidaRequest;
import com.GFinance.backend.dto.SaidaResponse;
import com.GFinance.backend.dto.ExclusaoDeLancamentoRequest;
import com.GFinance.backend.service.ExclusaoService;
import com.GFinance.backend.service.IdempotenciaService;
import com.GFinance.backend.service.SaidaService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/outflows")
public class SaidaController {

    private static final String ROTA_DE_CRIACAO = "POST /api/outflows";

    private final SaidaService service;
    private final IdempotenciaService idempotencia;
    private final ExclusaoService exclusao;

    public SaidaController(SaidaService service, IdempotenciaService idempotencia,
                           ExclusaoService exclusao) {
        this.service = service;
        this.idempotencia = idempotencia;
        this.exclusao = exclusao;
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestHeader(name = IdempotenciaService.CABECALHO, required = false) String chave,
                                   @Valid @RequestBody SaidaRequest dados) {
        return idempotencia.criarUmaVez(chave, ROTA_DE_CRIACAO, dados, () -> service.criar(dados));
    }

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

    /** POST (não DELETE) porque leva a senha de exclusão no corpo. Responde 204. */
    @PostMapping("/{id}/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id, @Valid @RequestBody ExclusaoDeLancamentoRequest pedido) {
        exclusao.excluirSaida(id, pedido);
    }
}
