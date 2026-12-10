package com.GFinance.backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.LongSupplier;

/**
 * Limite de requisições por IP, em janelas de 1 minuto, guardado na memória (o sistema roda numa instância só).
 * - login (site e app): poucas tentativas por minuto, contra tentativa de adivinhar senha;
 * - gravações (POST/PUT/PATCH/DELETE em /api): um teto folgado para uso normal, contra abuso.
 * Passou do limite: 429 no formato de erro da API, com Retry-After. Consultas (GET) não são limitadas.
 * O IP vem do proxy confiável (server.tomcat.remoteip), não de um cabeçalho que o cliente possa forjar.
 */
public class LimiteDeRequisicoesFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(LimiteDeRequisicoesFilter.class);

    static final long JANELA_MS = 60_000;
    private static final int MAXIMO_DE_CHAVES = 10_000;
    private static final Set<String> METODOS_DE_ESCRITA = Set.of("POST", "PUT", "PATCH", "DELETE");
    private static final Set<String> ROTAS_DE_LOGIN = Set.of("/api/auth/login", "/api/auth/device-login");

    private final int limiteDeLogin;
    private final int limiteDeEscrita;
    private final JsonMapper jsonMapper;
    private final LongSupplier relogio;
    private final ConcurrentHashMap<String, Janela> janelas = new ConcurrentHashMap<>();

    private static final class Janela {
        final long inicio;
        final AtomicInteger contagem = new AtomicInteger();

        Janela(long inicio) {
            this.inicio = inicio;
        }
    }

    public LimiteDeRequisicoesFilter(int limiteDeLogin, int limiteDeEscrita, JsonMapper jsonMapper) {
        this(limiteDeLogin, limiteDeEscrita, jsonMapper, System::currentTimeMillis);
    }

    LimiteDeRequisicoesFilter(int limiteDeLogin, int limiteDeEscrita, JsonMapper jsonMapper, LongSupplier relogio) {
        this.limiteDeLogin = limiteDeLogin;
        this.limiteDeEscrita = limiteDeEscrita;
        this.jsonMapper = jsonMapper;
        this.relogio = relogio;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String tipo = classificar(request);
        int limite = "login".equals(tipo) ? limiteDeLogin : limiteDeEscrita;
        if (tipo == null || limite <= 0) {
            chain.doFilter(request, response);
            return;
        }

        long agora = relogio.getAsLong();
        if (janelas.size() > MAXIMO_DE_CHAVES) {
            janelas.values().removeIf(janela -> agora - janela.inicio >= JANELA_MS);
        }
        Janela janela = janelas.compute(tipo + "|" + request.getRemoteAddr(),
                (chave, atual) -> atual == null || agora - atual.inicio >= JANELA_MS ? new Janela(agora) : atual);

        if (janela.contagem.incrementAndGet() > limite) {
            long segundos = Math.max(1, (janela.inicio + JANELA_MS - agora + 999) / 1000);
            response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(segundos));
            log.warn("Limite de requisições atingido ({})", tipo);
            RespostaDeErro.escrever(response, jsonMapper, HttpStatus.TOO_MANY_REQUESTS,
                    "Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.");
            return;
        }
        chain.doFilter(request, response);
    }

    private static String classificar(HttpServletRequest request) {
        String metodo = request.getMethod();
        if (!METODOS_DE_ESCRITA.contains(metodo)) {
            return null;
        }
        String caminho = request.getRequestURI().substring(request.getContextPath().length());
        if (ROTAS_DE_LOGIN.contains(caminho)) {
            return "login";
        }
        return caminho.startsWith("/api/") ? "escrita" : null;
    }
}
