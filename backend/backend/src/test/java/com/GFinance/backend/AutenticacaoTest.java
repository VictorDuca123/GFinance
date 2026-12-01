package com.GFinance.backend;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AutenticacaoTest extends TesteDeIntegracao {

    private MvcResult tentarLogin(String usuario, String senha, int statusEsperado) throws Exception {
        return mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", usuario, "password", senha))))
                .andExpect(status().is(statusEsperado))
                .andReturn();
    }

    @Test
    void loginCorretoResponde204TrocaOIdDaSessaoEEntregaNovoTokenCsrf() throws Exception {
        MockHttpSession sessao = new MockHttpSession();
        String idAntesDoLogin = sessao.getId();

        mvc.perform(post("/api/auth/login")
                        .session(sessao)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", USUARIO_DE_TESTE, "password", SENHA_DE_TESTE))))
                .andExpect(status().isNoContent())
                .andExpect(cookie().exists("XSRF-TOKEN"));

        assertThat(sessao.getId()).isNotEqualTo(idAntesDoLogin);
        mvc.perform(get("/api/auth/me").session(sessao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(USUARIO_DE_TESTE));
    }

    @Test
    void senhaErradaEUsuarioInexistenteRecebemAMesmaMensagem() throws Exception {
        String senhaErrada = corpo(tentarLogin(USUARIO_DE_TESTE, "senha-errada-123", 401));
        String usuarioInexistente = corpo(tentarLogin("usuario-que-nao-existe", "qualquer-senha-123", 401));

        assertThat((String) JsonPath.read(senhaErrada, "$.message"))
                .isEqualTo(JsonPath.read(usuarioInexistente, "$.message"));
    }

    @Test
    void loginComCamposVaziosResponde422ComOsCampos() throws Exception {
        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"\",\"password\":\"\"}"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors[*].field").value(org.hamcrest.Matchers.containsInAnyOrder("username", "password")));
    }

    @Test
    void cincoSenhasErradasBloqueiamPorQuinzeMinutosMesmoComASenhaCerta() throws Exception {
        for (int tentativa = 1; tentativa <= 4; tentativa++) {
            tentarLogin(USUARIO_DE_TESTE, "senha-errada-123", 401);
        }
        tentarLogin(USUARIO_DE_TESTE, "senha-errada-123", 423);
        tentarLogin(USUARIO_DE_TESTE, SENHA_DE_TESTE, 423);

        jdbc.update("UPDATE app_users SET locked_until = LOCALTIMESTAMP - INTERVAL '1 minute' WHERE username = ?",
                USUARIO_DE_TESTE);

        tentarLogin(USUARIO_DE_TESTE, SENHA_DE_TESTE, 204);
    }

    @Test
    void loginCertoZeraAsTentativasErradas() throws Exception {
        for (int tentativa = 1; tentativa <= 4; tentativa++) {
            tentarLogin(USUARIO_DE_TESTE, "senha-errada-123", 401);
        }
        tentarLogin(USUARIO_DE_TESTE, SENHA_DE_TESTE, 204);
        tentarLogin(USUARIO_DE_TESTE, "senha-errada-123", 401);
    }

    @Test
    void logoutEncerraASessao() throws Exception {
        Sessao sessao = entrar();

        mvc.perform(logado(post("/api/auth/logout"), sessao)).andExpect(status().isNoContent());

        mvc.perform(get("/api/auth/me").session(sessao.http())).andExpect(status().isUnauthorized());
    }

    @Test
    void senhaFicaGuardadaComBCryptForca12() {
        String hash = jdbc.queryForObject("SELECT password_hash FROM app_users WHERE username = ?",
                String.class, USUARIO_DE_TESTE);

        assertThat(hash).matches("^\\$2[aby]?\\$12\\$.{53}$");
    }
}
