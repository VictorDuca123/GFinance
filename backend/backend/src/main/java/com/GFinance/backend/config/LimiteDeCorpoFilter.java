package com.GFinance.backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;

/**
 * Limite de tamanho do corpo das requisições da API (os pedidos do sistema têm poucos KB).
 * Com Content-Length acima do limite: 413 sem ler o corpo. Sem Content-Length (envio em partes),
 * a leitura é cortada ao passar do limite e a requisição termina em 400, nunca em 500.
 */
public class LimiteDeCorpoFilter extends OncePerRequestFilter {

    private final long limiteEmBytes;
    private final JsonMapper jsonMapper;

    public LimiteDeCorpoFilter(long limiteEmBytes, JsonMapper jsonMapper) {
        this.limiteEmBytes = limiteEmBytes;
        this.jsonMapper = jsonMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        long tamanho = request.getContentLengthLong();
        if (tamanho > limiteEmBytes) {
            RespostaDeErro.escrever(response, jsonMapper, HttpStatus.CONTENT_TOO_LARGE,
                    "Os dados enviados são grandes demais.");
            return;
        }
        chain.doFilter(tamanho < 0 ? new PedidoLimitado(request, limiteEmBytes) : request, response);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().substring(request.getContextPath().length()).startsWith("/api/");
    }

    static final class CorpoGrandeDemaisException extends IOException {
        CorpoGrandeDemaisException() {
            super("Corpo da requisição acima do limite");
        }
    }

    private static final class PedidoLimitado extends HttpServletRequestWrapper {

        private final long limite;
        private ServletInputStream entrada;

        PedidoLimitado(HttpServletRequest request, long limite) {
            super(request);
            this.limite = limite;
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            if (entrada == null) {
                entrada = new EntradaLimitada(super.getInputStream(), limite);
            }
            return entrada;
        }
    }

    private static final class EntradaLimitada extends ServletInputStream {

        private final ServletInputStream original;
        private final long limite;
        private long lidos;

        EntradaLimitada(ServletInputStream original, long limite) {
            this.original = original;
            this.limite = limite;
        }

        private void contar(long quantidade) throws IOException {
            lidos += quantidade;
            if (lidos > limite) {
                throw new CorpoGrandeDemaisException();
            }
        }

        @Override
        public int read() throws IOException {
            int valor = original.read();
            if (valor >= 0) {
                contar(1);
            }
            return valor;
        }

        @Override
        public int read(byte[] destino, int inicio, int quantidade) throws IOException {
            int lidosAgora = original.read(destino, inicio, quantidade);
            if (lidosAgora > 0) {
                contar(lidosAgora);
            }
            return lidosAgora;
        }

        @Override
        public boolean isFinished() { return original.isFinished(); }

        @Override
        public boolean isReady() { return original.isReady(); }

        @Override
        public void setReadListener(ReadListener ouvinte) { original.setReadListener(ouvinte); }
    }
}
