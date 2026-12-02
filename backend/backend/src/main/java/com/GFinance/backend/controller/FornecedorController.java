package com.GFinance.backend.controller;

import com.GFinance.backend.dto.ExclusaoRequest;
import com.GFinance.backend.service.ExclusaoService;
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

    private final ExclusaoService exclusao;

    private final FornecedorService service;

    public FornecedorController(FornecedorService service, ExclusaoService exclusao) {
        this.service = service;
        this.exclusao = exclusao;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FornecedorResponse criar(@Valid @RequestBody FornecedorRequest dados) {
        return service.criar(dados);
    }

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

    /** POST (não DELETE) porque leva a senha e as opções no corpo. Responde 204. */
    @PostMapping("/{id}/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id, @Valid @RequestBody ExclusaoRequest pedido) {
        exclusao.excluirFornecedor(id, pedido);
    }
}
