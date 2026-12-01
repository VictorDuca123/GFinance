package com.GFinance.backend.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;
import java.time.Duration;

@Configuration
public class SiteWebConfig implements WebMvcConfigurer {

    private static final String PASTA_DO_SITE = "classpath:/static/";
    private static final String PAGINA_DO_APP = "index.html";

    private static final CacheControl CACHE_DE_ARQUIVO_VERSIONADO =
            CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registro) {
        servirArquivosVersionados(registro, "/_expo/static/**", "_expo/static/");
        servirArquivosVersionados(registro, "/assets/**", "assets/");

        registro.addResourceHandler("/**")
                .addResourceLocations(PASTA_DO_SITE)
                .setCacheControl(CacheControl.noCache())
                .resourceChain(true)
                .addResolver(new ArquivoOuPaginaDoApp());
    }

    private static void servirArquivosVersionados(ResourceHandlerRegistry registro, String rota, String subpasta) {
        registro.addResourceHandler(rota)
                .addResourceLocations(PASTA_DO_SITE + subpasta)
                .setCacheControl(CACHE_DE_ARQUIVO_VERSIONADO)
                .resourceChain(true)
                .addResolver(new PathResourceResolver());
    }

    private static class ArquivoOuPaginaDoApp extends PathResourceResolver {

        @Override
        protected Resource getResource(String caminho, Resource pasta) throws IOException {
            Resource arquivo = super.getResource(caminho, pasta);
            if (arquivo != null) {
                return arquivo;
            }
            if (ehRotaDaApi(caminho)) {
                return null;
            }
            return super.getResource(PAGINA_DO_APP, pasta);
        }

        private static boolean ehRotaDaApi(String caminho) {
            return caminho.equals("api") || caminho.startsWith("api/");
        }
    }
}
