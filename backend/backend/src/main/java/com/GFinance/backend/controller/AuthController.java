package com.GFinance.backend.controller;

import com.GFinance.backend.config.SessaoMaximaFilter;
import com.GFinance.backend.dto.LoginRequest;
import com.GFinance.backend.dto.UsuarioLogadoResponse;
import com.GFinance.backend.service.AutenticacaoService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AutenticacaoService autenticacaoService;
    private final CsrfTokenRepository csrfTokenRepository;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();
    private final SecurityContextHolderStrategy contextHolder = SecurityContextHolder.getContextHolderStrategy();

    public AuthController(AutenticacaoService autenticacaoService, CsrfTokenRepository csrfTokenRepository) {
        this.autenticacaoService = autenticacaoService;
        this.csrfTokenRepository = csrfTokenRepository;
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void login(@Valid @RequestBody LoginRequest dados,
                      HttpServletRequest request, HttpServletResponse response) {
        // 1) Confere usuário e senha (se errar, lança 401 ou 423)
        String username = autenticacaoService.autenticar(dados.username(), dados.password());

        // 2) Cria a sessão e troca o id dela (proteção contra "fixação de sessão")
        request.getSession(true);
        request.changeSessionId();
        request.getSession().setAttribute(SessaoMaximaFilter.ATRIBUTO_LOGIN_EM, System.currentTimeMillis());

        // 3) Guarda na sessão "quem está logado"
        Authentication autenticacao = UsernamePasswordAuthenticationToken.authenticated(
                username, null, AuthorityUtils.NO_AUTHORITIES);
        SecurityContext contexto = contextHolder.createEmptyContext();
        contexto.setAuthentication(autenticacao);
        contextHolder.setContext(contexto);
        securityContextRepository.saveContext(contexto, request, response);

        // 4) Gera um token CSRF novo para esta sessão (vai no cookie XSRF-TOKEN)
        CsrfToken novoToken = csrfTokenRepository.generateToken(request);
        csrfTokenRepository.saveToken(novoToken, request, response);
    }

    @GetMapping("/me")
    public UsuarioLogadoResponse me(Authentication autenticacao) {
        return new UsuarioLogadoResponse(autenticacao.getName());
    }

    // O POST /api/auth/logout é feito pelo próprio Spring Security (ver SegurancaConfig).
}