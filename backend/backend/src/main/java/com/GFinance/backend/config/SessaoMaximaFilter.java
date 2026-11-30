package com.GFinance.backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;

/**
 * O Tomcat já derruba a sessão depois de 30 min parada (server.servlet.session.timeout).
 * Este filtro coloca o outro limite: no máximo 8 h desde o login, mesmo se a pessoa estiver usando.
 */
public class SessaoMaximaFilter extends OncePerRequestFilter {

    public static final String ATRIBUTO_LOGIN_EM = "GFINANCE_LOGIN_EM";
    private static final long DURACAO_MAXIMA_MS = Duration.ofHours(8).toMillis();

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        HttpSession sessao = request.getSession(false);
        if (sessao != null) {
            Object loginEm = sessao.getAttribute(ATRIBUTO_LOGIN_EM);
            if (loginEm instanceof Long inicio && System.currentTimeMillis() - inicio > DURACAO_MAXIMA_MS) {
                sessao.invalidate(); // passou de 8 h: a pessoa precisa entrar de novo
            }
        }
        chain.doFilter(request, response);
    }
}