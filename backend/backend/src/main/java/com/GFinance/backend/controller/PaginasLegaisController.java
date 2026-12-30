package com.GFinance.backend.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Páginas públicas exigidas pela App Store e pela LGPD: /privacidade, /termos e /suporte (sem login).
 * O nome e o e-mail do responsável vêm de variáveis de ambiente (PRIVACIDADE_RESPONSAVEL e PRIVACIDADE_EMAIL),
 * para não ficarem no código do repositório. Sem elas, a página mostra "a definir".
 */
@RestController
public class PaginasLegaisController {

    static final String ATUALIZADA_EM = "10 de dezembro de 2026";
    private static final String A_DEFINIR = "a definir";

    private static final String ESTILO = """
            *{box-sizing:border-box}
            body{margin:0;background:#F7F8F6;color:#111;font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
            main{max-width:760px;margin:0 auto;padding:40px 24px 64px}
            .marca{margin:0 0 8px;font-weight:800;font-size:20px;color:#2A5530}
            h1{margin:0;font-size:32px;line-height:1.2;color:#0E2215}
            h2{margin:32px 0 8px;font-size:21px;color:#0E2215}
            .data{margin:8px 0 24px;color:#4A4F47}
            ul{padding-left:22px}li{margin:6px 0}
            a{color:#2A5530;font-weight:600}
            .rodape{margin-top:40px;padding-top:16px;border-top:1px solid #E1E6DE}
            """;

    private final String privacidade;
    private final String termos;
    private final String suporte;

    public PaginasLegaisController(
            @Value("${gfinance.privacidade.responsavel:}") String responsavel,
            @Value("${gfinance.privacidade.email:}") String email) {
        this.privacidade = montar("paginas/privacidade.html", responsavel, email);
        this.termos = montar("paginas/termos.html", responsavel, email);
        this.suporte = montar("paginas/suporte.html", responsavel, email);
    }

    @GetMapping("/privacidade")
    public ResponseEntity<String> privacidade() {
        return pagina(privacidade);
    }

    @GetMapping("/termos")
    public ResponseEntity<String> termos() {
        return pagina(termos);
    }

    @GetMapping("/suporte")
    public ResponseEntity<String> suporte() {
        return pagina(suporte);
    }

    private static ResponseEntity<String> pagina(String html) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .contentType(new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8))
                .body(html);
    }

    static String montar(String arquivo, String responsavel, String email) {
        String modelo;
        try (var entrada = new ClassPathResource(arquivo).getInputStream()) {
            modelo = new String(entrada.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException("Página não encontrada: " + arquivo, e);
        }
        return modelo
                .replace("{{ESTILO}}", ESTILO)
                .replace("{{ATUALIZADA_EM}}", ATUALIZADA_EM)
                .replace("{{RESPONSAVEL}}", texto(responsavel))
                .replace("{{EMAIL}}", texto(email));
    }

    /** Valor da variável de ambiente, sempre escapado (nunca vira HTML). */
    private static String texto(String valor) {
        return valor == null || valor.isBlank() ? A_DEFINIR : HtmlUtils.htmlEscape(valor.strip(), "UTF-8");
    }
}
