package com.GFinance.backend.config;

import com.GFinance.backend.service.SessaoDeAparelhoService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.Optional;

/**
 * Autenticação do app (iPhone/iPad) por "Authorization: Bearer <token>".
 * Vale só para a requisição: não cria sessão nem cookie. Token inválido ou vencido responde 401 na hora.
 * O site continua com sessão por cookie + CSRF; este filtro não faz nada quando não há o cabeçalho.
 */
public class TokenDeAparelhoFilter extends OncePerRequestFilter {

    private static final String PREFIXO = "Bearer ";

    private final SessaoDeAparelhoService service;
    private final JsonMapper jsonMapper;
    private final SecurityContextHolderStrategy contextHolder = SecurityContextHolder.getContextHolderStrategy();

    public TokenDeAparelhoFilter(SessaoDeAparelhoService service, JsonMapper jsonMapper) {
        this.service = service;
        this.jsonMapper = jsonMapper;
    }

    /** true quando a requisição traz um token de aparelho (usado também para dispensar o CSRF). */
    public static boolean temToken(HttpServletRequest request) {
        String cabecalho = request.getHeader(HttpHeaders.AUTHORIZATION);
        return cabecalho != null && cabecalho.regionMatches(true, 0, PREFIXO, 0, PREFIXO.length());
    }

    /** O token do cabeçalho, ou null. */
    public static String token(HttpServletRequest request) {
        return temToken(request) ? request.getHeader(HttpHeaders.AUTHORIZATION).substring(PREFIXO.length()).strip() : null;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        if (!temToken(request)) {
            chain.doFilter(request, response);
            return;
        }

        Optional<String> usuario = service.autenticar(token(request));
        if (usuario.isEmpty()) {
            RespostaDeErro.escrever(response, jsonMapper, HttpStatus.UNAUTHORIZED,
                    "Sua sessão neste aparelho terminou. Entre de novo para continuar.");
            return;
        }

        SecurityContext contexto = contextHolder.createEmptyContext();
        contexto.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                usuario.get(), null, AuthorityUtils.NO_AUTHORITIES));
        contextHolder.setContext(contexto);
        chain.doFilter(request, response);
    }

    /** Só as rotas da API. O login do app não precisa (e não deve depender) de um token antigo. */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String caminho = request.getRequestURI().substring(request.getContextPath().length());
        return !caminho.startsWith("/api/")
                || caminho.equals("/api/auth/login")
                || caminho.equals("/api/auth/device-login");
    }
}
