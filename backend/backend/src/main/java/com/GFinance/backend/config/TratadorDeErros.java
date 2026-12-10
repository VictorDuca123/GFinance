package com.GFinance.backend.config;

import com.GFinance.backend.dto.ErroApiResponse;
import com.GFinance.backend.dto.ErroApiResponse.CampoComErro;
import com.GFinance.backend.service.ChaveIdempotenciaInvalidaException;
import com.GFinance.backend.service.ExclusaoIndisponivelException;
import com.GFinance.backend.service.SenhaDeExclusaoInvalidaException;
import com.GFinance.backend.service.IdempotenciaService;
import com.GFinance.backend.service.LoginInvalidoException;
import com.GFinance.backend.service.RegistroNaoEncontradoException;
import com.GFinance.backend.service.RegraDeNegocioException;
import com.GFinance.backend.service.ResponsavelInvalidoException;
import com.GFinance.backend.service.UsuarioBloqueadoException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.List;

@RestControllerAdvice
public class TratadorDeErros {

    private static final Logger log = LoggerFactory.getLogger(TratadorDeErros.class);

    private static Throwable semMensagens(Throwable original) {
        Throwable copia = new Throwable(original.getClass().getName());
        copia.setStackTrace(original.getStackTrace());
        Throwable causa = original.getCause();
        if (causa != null && causa != original) {
            copia.initCause(semMensagens(causa));
        }
        return copia;
    }

    private ResponseEntity<ErroApiResponse> resposta(HttpStatus status, String mensagem) {
        return resposta(status, mensagem, List.of());
    }

    private ResponseEntity<ErroApiResponse> resposta(HttpStatus status, String mensagem,
                                                     List<CampoComErro> campos) {
        return ResponseEntity.status(status).body(new ErroApiResponse(status.value(), mensagem, campos));
    }


    @ExceptionHandler(LoginInvalidoException.class)
    public ResponseEntity<ErroApiResponse> loginInvalido(LoginInvalidoException e) {
        return resposta(HttpStatus.UNAUTHORIZED, e.getMessage());
    }

    @ExceptionHandler(UsuarioBloqueadoException.class)
    public ResponseEntity<ErroApiResponse> usuarioBloqueado(UsuarioBloqueadoException e) {
        return resposta(HttpStatus.LOCKED, e.getMessage());
    }


    @ExceptionHandler(ResponsavelInvalidoException.class)
    public ResponseEntity<ErroApiResponse> responsavelInvalido(ResponsavelInvalidoException e) {
        return resposta(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage(),
                List.of(new CampoComErro("responsibleId", e.getMessage())));
    }

    @ExceptionHandler(SenhaDeExclusaoInvalidaException.class)
    public ResponseEntity<ErroApiResponse> senhaDeExclusaoInvalida(SenhaDeExclusaoInvalidaException e) {
        return resposta(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage(),
                List.of(new CampoComErro("password", e.getMessage())));
    }

    @ExceptionHandler(ExclusaoIndisponivelException.class)
    public ResponseEntity<ErroApiResponse> exclusaoIndisponivel(ExclusaoIndisponivelException e) {
        // 422 com a mensagem: o app mostra o texto como veio (o 423 do app é o bloqueio do login).
        return resposta(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage());
    }

    @ExceptionHandler(ChaveIdempotenciaInvalidaException.class)
    public ResponseEntity<ErroApiResponse> chaveIdempotenciaInvalida(ChaveIdempotenciaInvalidaException e) {
        return resposta(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage(),
                List.of(new CampoComErro(IdempotenciaService.CABECALHO, e.getMessage())));
    }

    @ExceptionHandler(RegraDeNegocioException.class)
    public ResponseEntity<ErroApiResponse> regraDeNegocio(RegraDeNegocioException e) {
        return resposta(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErroApiResponse> camposInvalidos(MethodArgumentNotValidException e) {
        List<CampoComErro> campos = e.getBindingResult().getFieldErrors().stream()
                .map(erro -> new CampoComErro(erro.getField(), erro.getDefaultMessage()))
                .toList();
        String mensagem = campos.isEmpty() ? "Dados inválidos." : campos.get(0).message();
        return resposta(HttpStatus.UNPROCESSABLE_CONTENT, mensagem, campos);
    }


    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErroApiResponse> jsonInvalido(HttpMessageNotReadableException e) {
        return resposta(HttpStatus.BAD_REQUEST,
                "Dados em formato inválido. Confira os números e as datas (aaaa-mm-dd).");
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ErroApiResponse> naoEJson(HttpMediaTypeNotSupportedException e) {
        return resposta(HttpStatus.BAD_REQUEST, "Envie os dados em formato JSON.");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErroApiResponse> parametroFaltando(MissingServletRequestParameterException e) {
        String mensagem = "O parâmetro '" + e.getParameterName() + "' é obrigatório.";
        return resposta(HttpStatus.BAD_REQUEST, mensagem,
                List.of(new CampoComErro(e.getParameterName(), mensagem)));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErroApiResponse> tipoInvalido(MethodArgumentTypeMismatchException e) {
        String mensagem = "Valor inválido para '" + e.getName() + "'.";
        return resposta(HttpStatus.BAD_REQUEST, mensagem,
                List.of(new CampoComErro(e.getName(), mensagem)));
    }


    @ExceptionHandler(RegistroNaoEncontradoException.class)
    public ResponseEntity<ErroApiResponse> naoEncontrado(RegistroNaoEncontradoException e) {
        return resposta(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErroApiResponse> enderecoInexistente(NoResourceFoundException e) {
        return resposta(HttpStatus.NOT_FOUND, "Endereço não encontrado.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErroApiResponse> metodoNaoPermitido(HttpRequestMethodNotSupportedException e) {
        return resposta(HttpStatus.METHOD_NOT_ALLOWED, "Operação não permitida neste endereço.");
    }


    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErroApiResponse> violacaoNoBanco(DataIntegrityViolationException e) {
        log.warn("Violação de integridade no banco ({})", e.getMostSpecificCause().getClass().getSimpleName());
        return resposta(HttpStatus.CONFLICT, "A operação conflita com dados já existentes.");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErroApiResponse> erroInesperado(Exception e) {
        log.error("Erro inesperado", semMensagens(e));
        return resposta(HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno. Tente novamente mais tarde.");
    }
}