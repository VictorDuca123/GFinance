package com.GFinance.backend;

import com.GFinance.backend.config.TratadorDeErros;
import com.GFinance.backend.service.AdminInicialService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.MediaType;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(OutputCaptureExtension.class)
class LogsSemDadosSensiveisTest extends TesteDeIntegracao {

    private static final String NOME_SIGILOSO = "Cliente Sigiloso Teste";
    private static final String VALOR_SIGILOSO = "4321.99";
    private static final String SENHA_ERRADA = "senha-errada-sigilosa";

    @Autowired
    private AdminInicialService adminInicial;

    @Test
    void loginCadastroEErrosNaoGravamSenhaCookieNomeOuValor(CapturedOutput saida) throws Exception {
        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", USUARIO_DE_TESTE, "password", SENHA_ERRADA))))
                .andExpect(status().isUnauthorized());
        Sessao sessao = entrar();
        long cliente = criarCliente(sessao, NOME_SIGILOSO, VALOR_SIGILOSO);
        mvc.perform(logado(post("/api/receipts"), sessao)
                        .header("Idempotency-Key", "chave-sigilosa-123")
                        .content(entrada(cliente, VALOR_SIGILOSO, LocalDate.now(ZoneId.of("America/Sao_Paulo")).toString())))
                .andExpect(status().isCreated());
        mvc.perform(logado(post("/api/clients"), sessao)
                        .content("{\"name\":\"" + NOME_SIGILOSO + "\",\"totalToReceive\":\"abc\"}"))
                .andExpect(status().isBadRequest());

        assertThat(saida.getAll()).doesNotContain(
                SENHA_DE_TESTE, SENHA_ERRADA, NOME_SIGILOSO, VALOR_SIGILOSO,
                sessao.tokenCsrf(), "chave-sigilosa-123");
    }

    @Test
    void criacaoDoAdministradorNaoGravaONomeDeUsuario(CapturedOutput saida) {
        jdbc.update("DELETE FROM app_users");

        adminInicial.run(null);

        assertThat(saida.getAll()).contains("Administrador inicial criado.");
        assertThat(saida.getAll()).doesNotContain(USUARIO_DE_TESTE, SENHA_DE_TESTE);
    }

    @Test
    void erroInesperadoRegistraOTipoMasNaoAMensagem(CapturedOutput saida) {
        new TratadorDeErros().erroInesperado(
                new IllegalStateException("falhou para " + NOME_SIGILOSO,
                        new IllegalArgumentException("valor " + VALOR_SIGILOSO)));

        assertThat(saida.getAll())
                .contains("java.lang.IllegalStateException", "java.lang.IllegalArgumentException")
                .doesNotContain(NOME_SIGILOSO, VALOR_SIGILOSO);
    }
}
