package com.GFinance.backend.config;

import com.GFinance.backend.dto.ErroApiResponse;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;

@Configuration
public class SegurancaConfig {

    /** BCrypt com força 12 (o mínimo pedido é 10). Cada +1 dobra o tempo de quem tenta adivinhar. */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    /** Cookie XSRF-TOKEN: o app lê esse cookie e devolve o valor no cabeçalho X-XSRF-TOKEN. */
    @Bean
    public CsrfTokenRepository csrfTokenRepository(
            @Value("${server.servlet.session.cookie.secure:true}") boolean cookieSeguro) {
        CookieCsrfTokenRepository repositorio = CookieCsrfTokenRepository.withHttpOnlyFalse();
        repositorio.setCookiePath("/");
        repositorio.setCookieCustomizer(cookie -> cookie.secure(cookieSeguro).sameSite("Lax"));
        return repositorio;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   CsrfTokenRepository csrfTokenRepository,
                                                   JsonMapper jsonMapper) throws Exception {
        http
                // Quem pode acessar o quê
                .authorizeHttpRequests(regras -> regras
                        .requestMatchers("/api/auth/login").permitAll()
                        .requestMatchers("/api/**").authenticated()
                        // O resto (Swagger no perfil dev e, mais tarde, o site em "/") fica aberto.
                        .anyRequest().permitAll())

                // CSRF com cookie, exceto no login
                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfTokenRepository)
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        .ignoringRequestMatchers("/api/auth/login"))
                .addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class)

                // Sessão: só é criada no login; limite de 8 h
                .sessionManagement(sessao -> sessao.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .addFilterBefore(new SessaoMaximaFilter(), SecurityContextHolderFilter.class)
                .requestCache(cache -> cache.disable())

                // Sem tela de login do Spring e sem janela de senha do navegador
                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())

                // Logout: POST /api/auth/logout -> 204, apaga a sessão e o cookie
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT))
                        .deleteCookies("JSESSIONID"))

                // Erros de segurança em JSON (sem redirecionar para página de login)
                .exceptionHandling(erros -> erros
                        .authenticationEntryPoint((request, response, e) ->
                                escreverErro(response, jsonMapper, HttpStatus.UNAUTHORIZED,
                                        "Faça login para continuar."))
                        .accessDeniedHandler((request, response, e) ->
                                escreverErro(response, jsonMapper, HttpStatus.FORBIDDEN,
                                        "Token de segurança ausente ou inválido. Recarregue e tente de novo.")));

        return http.build();
    }

    private static void escreverErro(HttpServletResponse response, JsonMapper jsonMapper,
                                     HttpStatus status, String mensagem) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        jsonMapper.writeValue(response.getOutputStream(), new ErroApiResponse(status.value(), mensagem));
    }
}