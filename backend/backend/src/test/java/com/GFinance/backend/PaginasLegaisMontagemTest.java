package com.GFinance.backend;

import com.GFinance.backend.controller.PaginasLegaisController;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Teste de unidade (não precisa de banco): montagem das páginas de privacidade e termos. */
class PaginasLegaisMontagemTest {

    @Test
    void semVariaveisMostraADefinir() {
        var controller = new PaginasLegaisController("", "  ");
        String html = controller.privacidade().getBody();

        assertThat(html).contains("Política de Privacidade").contains("a definir").doesNotContain("{{");
    }

    @Test
    void valoresSaoEscapadosENaoViramHtml() {
        var controller = new PaginasLegaisController("Maria <script>", "contato@exemplo.com");
        String html = controller.termos().getBody();

        assertThat(html).contains("Maria &lt;script&gt;").doesNotContain("Maria <script>")
                .contains("contato@exemplo.com").doesNotContain("{{");
    }

    @Test
    void paginasSaoHtmlEmUtf8() {
        var resposta = new PaginasLegaisController("Fulana", "f@exemplo.com").privacidade();

        assertThat(resposta.getHeaders().getContentType()).hasToString("text/html;charset=UTF-8");
    }
}
