package com.GFinance.backend.service;

/** A exclusão não pode ser feita agora: senha não configurada no servidor ou bloqueada por erros seguidos. */
public class ExclusaoIndisponivelException extends RuntimeException {

    private final boolean bloqueada;

    public ExclusaoIndisponivelException(String mensagem, boolean bloqueada) {
        super(mensagem);
        this.bloqueada = bloqueada;
    }

    public boolean isBloqueada() {
        return bloqueada;
    }
}
