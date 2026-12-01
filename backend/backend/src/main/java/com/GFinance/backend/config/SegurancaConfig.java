package com.GFinance.backend.config;

import com.GFinance.backend.dto.ErroApiResponse;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.ObjectPostProcessor;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.HeaderWriterFilter;
import org.springframework.security.web.header.writers.CacheControlHeadersWriter;
import org.springframework.security.web.header.writers.DelegatingRequestMatcherHeaderWriter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.header.writers.StaticHeadersWriter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

@Configuration
public class SegurancaConfig {

    private static final String POLITICA_DE_CONTEUDO =
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
            "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; " +
            "frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

    private static final long UM_ANO_EM_SEGUNDOS = Duration.ofDays(365).toSeconds();

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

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
                                                   JsonMapper jsonMapper,
                                                   @Value("${gfinance.seguranca.hsts:true}") boolean hstsLigado,
                                                   @Value("${gfinance.cors.origem-permitida:}") String origemCors)
            throws Exception {
        if (origemCors.isBlank()) {
            http.cors(cors -> cors.disable());
        } else {
            http.cors(cors -> cors.configurationSource(corsSomenteParaDesenvolvimento(origemCors)));
        }

        http
                .headers(cabecalhos -> cabecalhos
                        .withObjectPostProcessor(escreverCabecalhosNoInicio())
                        .cacheControl(cache -> cache.disable())
                        .addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(
                                PathPatternRequestMatcher.withDefaults().matcher("/api/**"),
                                new CacheControlHeadersWriter()))
                        .contentTypeOptions(tipo -> { })
                        .frameOptions(quadro -> quadro.deny())
                        .referrerPolicy(referencia -> referencia.policy(ReferrerPolicy.NO_REFERRER))
                        .contentSecurityPolicy(politica -> politica.policyDirectives(POLITICA_DE_CONTEUDO))
                        .addHeaderWriter(new StaticHeadersWriter("X-Robots-Tag", "noindex"))
                        .httpStrictTransportSecurity(hsts -> {
                            if (hstsLigado) {
                                hsts.maxAgeInSeconds(UM_ANO_EM_SEGUNDOS).includeSubDomains(true);
                            } else {
                                hsts.disable();
                            }
                        }))

                .authorizeHttpRequests(regras -> regras
                        .requestMatchers("/api/auth/login").permitAll()
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll())

                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfTokenRepository)
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        .ignoringRequestMatchers("/api/auth/login"))
                .addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class)

                .sessionManagement(sessao -> sessao.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .addFilterBefore(new SessaoMaximaFilter(), SecurityContextHolderFilter.class)
                .requestCache(cache -> cache.disable())

                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())

                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT))
                        .deleteCookies("JSESSIONID"))

                .exceptionHandling(erros -> erros
                        .authenticationEntryPoint((request, response, e) ->
                                escreverErro(response, jsonMapper, HttpStatus.UNAUTHORIZED,
                                        "Faça login para continuar."))
                        .accessDeniedHandler((request, response, e) ->
                                escreverErro(response, jsonMapper, HttpStatus.FORBIDDEN,
                                        "Token de segurança ausente ou inválido. Recarregue e tente de novo.")));

        return http.build();
    }

    private static ObjectPostProcessor<HeaderWriterFilter> escreverCabecalhosNoInicio() {
        return new ObjectPostProcessor<>() {
            @Override
            public <F extends HeaderWriterFilter> F postProcess(F filtro) {
                filtro.setShouldWriteHeadersEagerly(true);
                return filtro;
            }
        };
    }

    private static UrlBasedCorsConfigurationSource corsSomenteParaDesenvolvimento(String origem) {
        CorsConfiguration regras = new CorsConfiguration();
        regras.setAllowedOrigins(List.of(origem));
        regras.setAllowedMethods(List.of("GET", "POST", "PUT", "OPTIONS"));
        regras.setAllowedHeaders(List.of("Content-Type", "X-XSRF-TOKEN", "Idempotency-Key"));
        regras.setAllowCredentials(true);
        regras.setMaxAge(Duration.ofHours(1));
        UrlBasedCorsConfigurationSource fonte = new UrlBasedCorsConfigurationSource();
        fonte.registerCorsConfiguration("/api/**", regras);
        return fonte;
    }

    private static void escreverErro(HttpServletResponse response, JsonMapper jsonMapper,
                                     HttpStatus status, String mensagem) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        jsonMapper.writeValue(response.getOutputStream(), new ErroApiResponse(status.value(), mensagem));
    }
}