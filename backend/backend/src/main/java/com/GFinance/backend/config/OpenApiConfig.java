package com.GFinance.backend.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI gfinanceOpenApi() {
        return new OpenAPI().info(new Info()
                .title("GFinance API")
                .version("1.0")
                .description("API do sistema financeiro GFinance. "
                        + "Datas no formato AAAA-MM-DD, valores com ponto decimal. "
                        + "Todas as rotas /api exigem login (POST /api/auth/login). "
                        + "Erros seguem o formato {status, message, errors: [{field, message}]}."));
    }
}