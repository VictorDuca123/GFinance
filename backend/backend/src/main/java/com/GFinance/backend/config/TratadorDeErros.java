package com.GFinance.backend.config;

import com.GFinance.backend.dto.ErroApiResponse;
import com.GFinance.backend.dto.ErroResponse;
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
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.LocalDateTime;
import java.time.ZoneId;

@RestControllerAdvice
public class TratadorDeErros {

    private static final Logger log = LoggerFactory.getLogger(TratadorDeErros.class);
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private ResponseEntity<ErroResponse> resposta(HttpStatus status, String mensagem) {
        return ResponseEntity.status(status)
                .body(new ErroResponse(status.value(), mensagem, LocalDateTime.now(FUSO)));
    }

    // ===== Erros do login (já no formato novo do contrato: {status, message}) =====

    @ExceptionHandler(LoginInvalidoException.class)
    public ResponseEntity<ErroApiResponse> loginInvalido(LoginInvalidoException e) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new ErroApiResponse(HttpStatus.UNAUTHORIZED.value(), e.getMessage()));
    }

    @ExceptionHandler(UsuarioBloqueadoException.class)
    public ResponseEntity<ErroApiResponse> usuarioBloqueado(UsuarioBloqueadoException e) {
        return ResponseEntity.status(HttpStatus.LOCKED)
                .body(new ErroApiResponse(HttpStatus.LOCKED.value(), e.getMessage()));
    }

    // ===== Erros das nossas regras =====

    @ExceptionHandler(ResponsavelInvalidoException.class)
    public ResponseEntity<ErroResponse> responsavelInvalido(ResponsavelInvalidoException e) {
        return resposta(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(RegraDeNegocioException.class)
    public ResponseEntity<ErroResponse> regraDeNegocio(RegraDeNegocioException e) {
        return resposta(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(RegistroNaoEncontradoException.class)
    public ResponseEntity<ErroResponse> naoEncontrado(RegistroNaoEncontradoException e) {
        return resposta(HttpStatus.NOT_FOUND, e.getMessage());
    }

    // ===== Erros de dados enviados pelo app =====

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErroResponse> campoInvalido(MethodArgumentNotValidException e) {
        String mensagem = e.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(erro -> erro.getDefaultMessage())
                .orElse("Dados inválidos.");
        return resposta(HttpStatus.BAD_REQUEST, mensagem);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErroResponse> jsonInvalido(HttpMessageNotReadableException e) {
        return resposta(HttpStatus.BAD_REQUEST,
                "Corpo da requisição inválido. Confira o JSON, os números e as datas no formato AAAA-MM-DD.");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErroResponse> parametroFaltando(MissingServletRequestParameterException e) {
        return resposta(HttpStatus.BAD_REQUEST, "O parâmetro '" + e.getParameterName() + "' é obrigatório.");
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErroResponse> tipoInvalido(MethodArgumentTypeMismatchException e) {
        return resposta(HttpStatus.BAD_REQUEST, "Valor inválido para '" + e.getName() + "'.");
    }

    // ===== Erros de endereço e método =====

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErroResponse> enderecoInexistente(NoResourceFoundException e) {
        return resposta(HttpStatus.NOT_FOUND, "Endereço não encontrado.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErroResponse> metodoNaoPermitido(HttpRequestMethodNotSupportedException e) {
        return resposta(HttpStatus.METHOD_NOT_ALLOWED, "Operação não permitida neste endereço.");
    }

    // ===== Erros do banco e inesperados =====

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErroResponse> violacaoNoBanco(DataIntegrityViolationException e) {
        log.warn("Violação de integridade no banco", e);
        return resposta(HttpStatus.CONFLICT, "A operação conflita com dados já existentes.");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErroResponse> erroInesperado(Exception e) {
        log.error("Erro inesperado", e);
        return resposta(HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno. Tente novamente mais tarde.");
    }
}