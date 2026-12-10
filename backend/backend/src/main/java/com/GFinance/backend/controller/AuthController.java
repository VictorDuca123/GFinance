package com.GFinance.backend.controller;

import com.GFinance.backend.config.SessaoMaximaFilter;
import com.GFinance.backend.config.TokenDeAparelhoFilter;
import com.GFinance.backend.dto.LoginDeAparelhoRequest;
import com.GFinance.backend.dto.LoginDeAparelhoResponse;
import com.GFinance.backend.dto.LoginRequest;
import com.GFinance.backend.dto.UsuarioLogadoResponse;
import com.GFinance.backend.service.AutenticacaoService;
import com.GFinance.backend.service.SessaoDeAparelhoService;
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

import java.time.ZoneId;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final AutenticacaoService autenticacaoService;
    private final SessaoDeAparelhoService sessaoDeAparelhoService;
    private final CsrfTokenRepository csrfTokenRepository;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();
    private final SecurityContextHolderStrategy contextHolder = SecurityContextHolder.getContextHolderStrategy();

    public AuthController(AutenticacaoService autenticacaoService,
                          SessaoDeAparelhoService sessaoDeAparelhoService,
                          CsrfTokenRepository csrfTokenRepository) {
        this.autenticacaoService = autenticacaoService;
        this.sessaoDeAparelhoService = sessaoDeAparelhoService;
        this.csrfTokenRepository = csrfTokenRepository;
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void login(@Valid @RequestBody LoginRequest dados,
                      HttpServletRequest request, HttpServletResponse response) {
        String username = autenticacaoService.autenticar(dados.username(), dados.password());

        request.getSession(true);
        request.changeSessionId();
        request.getSession().setAttribute(SessaoMaximaFilter.ATRIBUTO_LOGIN_EM, System.currentTimeMillis());

        Authentication autenticacao = UsernamePasswordAuthenticationToken.authenticated(
                username, null, AuthorityUtils.NO_AUTHORITIES);
        SecurityContext contexto = contextHolder.createEmptyContext();
        contexto.setAuthentication(autenticacao);
        contextHolder.setContext(contexto);
        securityContextRepository.saveContext(contexto, request, response);

        CsrfToken novoToken = csrfTokenRepository.generateToken(request);
        csrfTokenRepository.saveToken(novoToken, request, response);
    }

    /**
     * Login do app (iPhone/iPad): o mesmo usuário e senha do site, com o mesmo bloqueio por tentativas.
     * Em vez de cookie, devolve um token só deste aparelho, que o app guarda no Keychain e manda em
     * "Authorization: Bearer ...". Não cria sessão HTTP.
     */
    @PostMapping("/device-login")
    public LoginDeAparelhoResponse loginDeAparelho(@Valid @RequestBody LoginDeAparelhoRequest dados) {
        String username = autenticacaoService.autenticar(dados.username(), dados.password());
        SessaoDeAparelhoService.NovaSessao sessao = sessaoDeAparelhoService.criar(username, dados.deviceName());
        return new LoginDeAparelhoResponse(sessao.token(), sessao.expiraEm().atZone(FUSO).toOffsetDateTime(), username);
    }

    /** "Sair" no app: o token deste aparelho deixa de valer na hora. */
    @PostMapping("/device-logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logoutDeAparelho(HttpServletRequest request) {
        sessaoDeAparelhoService.revogar(TokenDeAparelhoFilter.token(request));
    }

    @GetMapping("/me")
    public UsuarioLogadoResponse me(Authentication autenticacao) {
        return new UsuarioLogadoResponse(autenticacao.getName());
    }

}